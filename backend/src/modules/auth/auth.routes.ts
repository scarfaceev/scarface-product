import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import type { Request, RequestHandler, Response } from "express";
import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { env } from "../../config/env.js";
import { prisma } from "../../database/prisma.js";
import { createEmailProvider } from "../notifications/email-provider.js";
import { logger } from "../../config/logger.js";
import { AppError } from "../../utils/app-error.js";
import { isTrustedOrigin } from "../../utils/trusted-origin.js";
import {
  completeProfileSchema,
  loginSchema,
  passwordResetRequestSchema,
  passwordResetSchema,
  registerSchema,
} from "./auth.schemas.js";
import { resolveOAuthUser } from "./oauth.accounts.js";
import { validateEmailAddress } from "./email-validation.js";
import {
  buildAuthorizationUrl,
  completeAuthorization,
  type OAuthProvider,
  type OAuthTransaction,
} from "./oauth.providers.js";
import { clearSession, createSession, getSessionUserId } from "./session.js";

const providerSchema = z.enum(["google", "microsoft", "apple", "github"]);
const OAUTH_COOKIE_TTL = 600;
const EMAIL_VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000;

function safeUser(user: {
  id: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

function requireTrustedOrigin(req: Request): void {
  const origin = req.get("origin");
  const fetchSite = req.get("sec-fetch-site");
  if ((origin && !isTrustedOrigin(origin)) || (!origin && fetchSite === "cross-site")) {
    throw new AppError(403, "ORIGIN_NOT_ALLOWED", "This origin is not allowed.");
  }
}

function requireTrustedOAuthInitiator(req: Request): void {
  if (req.method === "POST") {
    requireTrustedOrigin(req);
    return;
  }
  const origin = req.get("origin");
  const referer = req.get("referer");
  const fetchSite = req.get("sec-fetch-site");
  let refererOrigin: string | null = null;
  if (referer) {
    try {
      const refererUrl = new URL(referer);
      if ((refererUrl.protocol !== "http:" && refererUrl.protocol !== "https:") ||
        refererUrl.username ||
        refererUrl.password) {
        throw new Error("Invalid Referer URL.");
      }
      refererOrigin = refererUrl.origin;
    } catch {
      throw new AppError(403, "ORIGIN_NOT_ALLOWED", "This origin is not allowed.");
    }
  }
  if ((origin && !isTrustedOrigin(origin)) ||
    (refererOrigin && !isTrustedOrigin(refererOrigin)) ||
    (fetchSite === "cross-site" && !refererOrigin)) {
    throw new AppError(403, "ORIGIN_NOT_ALLOWED", "This origin is not allowed.");
  }
}

function oauthCookieName(provider: OAuthProvider): string {
  return `scarface_oauth_${provider}`;
}

function oauthCookieAttributes(req: Request, provider: OAuthProvider): string[] {
  const isSecure = provider === "apple" || req.secure || env.NODE_ENV === "production";
  return [
    `SameSite=${provider === "apple" ? "None" : "Lax"}`,
    ...(isSecure ? ["Secure"] : []),
  ];
}

function setOAuthTransactionCookie(req: Request, res: Response, provider: OAuthProvider, transaction: OAuthTransaction): void {
  const value = Buffer.from(JSON.stringify(transaction)).toString("base64url");
  res.append("Set-Cookie", [
    `${oauthCookieName(provider)}=${value}`,
    "HttpOnly",
    "Path=/",
    `Max-Age=${OAUTH_COOKIE_TTL}`,
    ...oauthCookieAttributes(req, provider),
  ].join("; "));
}

function clearOAuthTransactionCookie(req: Request, res: Response, provider: OAuthProvider): void {
  res.append("Set-Cookie", [
    `${oauthCookieName(provider)}=`,
    "HttpOnly",
    "Path=/",
    "Max-Age=0",
    ...oauthCookieAttributes(req, provider),
  ].join("; "));
}

function readOAuthTransaction(req: Request, provider: OAuthProvider): OAuthTransaction | null {
  const name = oauthCookieName(provider);
  const cookie = req.headers.cookie?.split(";")
    .map((item) => item.trim())
    .find((item) => item.startsWith(`${name}=`));
  if (!cookie) return null;

  try {
    const value: unknown = JSON.parse(Buffer.from(cookie.slice(name.length + 1), "base64url").toString("utf8"));
    if (typeof value !== "object" || value === null || !("state" in value) ||
      typeof value.state !== "string" || !("codeVerifier" in value) ||
      typeof value.codeVerifier !== "string") return null;
    if (!/^[A-Za-z0-9_-]{43}$/.test(value.state) || !/^[A-Za-z0-9_-]{43,128}$/.test(value.codeVerifier)) return null;
    if ("nonce" in value && value.nonce !== undefined && typeof value.nonce !== "string") return null;
    if ("linkToUserId" in value && (typeof value.linkToUserId !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value.linkToUserId))) return null;
    return {
      state: value.state,
      codeVerifier: value.codeVerifier,
      ...("nonce" in value && typeof value.nonce === "string" ? { nonce: value.nonce } : {}),
      ...("linkToUserId" in value && typeof value.linkToUserId === "string" ? { linkToUserId: value.linkToUserId } : {}),
    };
  } catch {
    return null;
  }
}

function callbackParameters(req: Request): URL {
  const url = new URL(`/api/auth/oauth/${req.params.provider}/callback`, env.BACKEND_URL);
  const parameters = req.method === "POST" ? req.body as Record<string, unknown> : req.query;
  for (const [key, value] of Object.entries(parameters)) {
    if (typeof value === "string") url.searchParams.set(key, value);
  }
  return url;
}

function loginRedirect(error: string, linkProvider?: OAuthProvider): string {
  const url = new URL("/login.html", env.FRONTEND_URL);
  url.searchParams.set("oauthError", error);
  if (linkProvider) url.searchParams.set("linkProvider", linkProvider);
  return url.toString();
}

function emailVerificationRedirect(result: "invalid" | "expired" | "used" | "session_failed" | "unavailable"): string {
  const url = new URL("/login.html", env.FRONTEND_URL);
  url.searchParams.set("verification", result);
  return url.toString();
}

function appleProfileName(value: unknown): string | null {
  if (typeof value !== "string") return null;
  try {
    const user: unknown = JSON.parse(value);
    if (typeof user !== "object" || user === null || !("name" in user) ||
      typeof user.name !== "object" || user.name === null) return null;
    const name = user.name as Record<string, unknown>;
    const parts = [name.firstName, name.lastName].filter((part): part is string => typeof part === "string");
    const result = parts.join(" ").trim();
    return result || null;
  } catch {
    return null;
  }
}

function hashAuthToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "\"": "&quot;",
    "'": "&#39;",
  })[character] ?? character);
}

function emailVerificationMessage(email: string, token: string) {
  const verificationUrl = new URL("/api/auth/verify-email", env.BACKEND_URL);
  verificationUrl.searchParams.set("token", token);
  const link = escapeHtml(verificationUrl.toString());
  return {
    to: email,
    subject: "Verify your Scarface EV email address",
    text: `Verify your email address to activate your Scarface EV account: ${verificationUrl}`,
    html: `<p>Verify your email address to activate your Scarface EV account:</p><p><a href="${link}">Verify email address</a></p>`,
  };
}

function createAuthRateLimit(limit: number, skipSuccessfulRequests = true) {
  return rateLimit({
    windowMs: env.RATE_LIMIT_WINDOW_MS,
    limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    skipSuccessfulRequests,
  });
}

async function syncRegistrationToGoogleSheets(registration: {
  registeredAt: Date;
  fullName: string;
  phone: string;
  email: string;
}): Promise<void> {
  if (!env.GOOGLE_SHEETS_WEBHOOK_URL || !env.GOOGLE_SHEETS_SYNC_SECRET) return;

  try {
    const response = await fetch(env.GOOGLE_SHEETS_WEBHOOK_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        secret: env.GOOGLE_SHEETS_SYNC_SECRET,
        registeredAt: registration.registeredAt.toISOString(),
        fullName: registration.fullName,
        phone: registration.phone,
        email: registration.email,
      }),
      signal: AbortSignal.timeout(5_000),
    });
    if (!response.ok) {
      logger.warn({ status: response.status }, "Google Sheets registration sync returned an unsuccessful response.");
    }
  } catch (error) {
    const errorName = error instanceof Error ? error.name : "UnknownError";
    logger.warn({ errorName }, "Google Sheets registration sync failed.");
  }
}

export function authRouter(): Router {
  const router = Router();
  const credentialRateLimit = createAuthRateLimit(10);
  const resetRateLimit = createAuthRateLimit(5, false);
  const oauthStartRateLimit = createAuthRateLimit(10, false);

  const register: RequestHandler = async (req, res) => {
    requireTrustedOrigin(req);
    const input = registerSchema.parse(req.body);
    const existing = await prisma.user.findUnique({ where: { email: input.email } });
    if (existing) throw new AppError(409, "EMAIL_EXISTS", "An account already exists with this email.");
    const emailValidation = await validateEmailAddress(input.email);
    if (emailValidation.status === "undeliverable") {
      const message = emailValidation.reason === "disposable"
        ? "This email address appears to be disposable. Please use a permanent address."
        : emailValidation.suggestedEmail
          ? `Please check the spelling of your email address. Did you mean ${emailValidation.suggestedEmail}?`
          : "This email address appears to be undeliverable. Please check it.";
      res.status(422).json({
        error: {
          code: "EMAIL_UNDELIVERABLE",
          message,
          fields: [{ path: "email", message }],
        },
      });
      return;
    }
    const emailProvider = createEmailProvider();
    if (!emailProvider) {
      throw new AppError(503, "EMAIL_VERIFICATION_UNAVAILABLE", "Email verification is not configured.");
    }
    const passwordHash = await bcrypt.hash(input.password, 12);
    const token = randomBytes(32).toString("base64url");
    const tokenHash = hashAuthToken(token);
    const expiresAt = new Date(Date.now() + EMAIL_VERIFICATION_TTL_MS);
    const user = await prisma.$transaction(async (transaction) => {
      const createdUser = await transaction.user.create({
        data: {
          fullName: input.fullName,
          email: input.email,
          emailVerifiedAt: null,
          phone: input.phone ?? null,
          passwordHash,
        },
      });
      await transaction.emailVerificationToken.create({
        data: { userId: createdUser.id, tokenHash, expiresAt },
      });
      return createdUser;
    });
    if (!user.email) throw new AppError(500, "REGISTRATION_FAILED", "The account could not be created.");
    try {
      await emailProvider.send(emailVerificationMessage(user.email, token));
    } catch (error) {
      logger.error({ err: error }, "Registration verification email could not be delivered.");
      await prisma.user.delete({ where: { id: user.id } });
      throw new AppError(503, "EMAIL_VERIFICATION_UNAVAILABLE", "The verification email could not be sent. Please try again.");
    }
    await syncRegistrationToGoogleSheets({
      registeredAt: user.createdAt,
      fullName: input.fullName,
      phone: input.phone,
      email: user.email,
    });
    res.status(201).json({
      data: {
        ...safeUser(user),
        emailVerificationRequired: true,
        emailValidationStatus: emailValidation.status,
      },
    });
  };

  const login: RequestHandler = async (req, res) => {
    requireTrustedOrigin(req);
    const input = loginSchema.parse(req.body);
    const user = await prisma.user.findUnique({ where: { email: input.email } });
    if (!user?.passwordHash || !(await bcrypt.compare(input.password, user.passwordHash))) {
      throw new AppError(401, "INVALID_CREDENTIALS", "Email or password is incorrect.");
    }
    if (!user.emailVerifiedAt) {
      if (!user.email) {
        throw new AppError(401, "INVALID_CREDENTIALS", "Email or password is incorrect.");
      }
      const emailProvider = createEmailProvider();
      if (!emailProvider) {
        throw new AppError(503, "EMAIL_VERIFICATION_UNAVAILABLE", "Email verification is not configured.");
      }
      const token = randomBytes(32).toString("base64url");
      const tokenHash = hashAuthToken(token);
      const expiresAt = new Date(Date.now() + EMAIL_VERIFICATION_TTL_MS);
      await prisma.$transaction(async (transaction) => {
        await transaction.emailVerificationToken.updateMany({
          where: { userId: user.id, usedAt: null },
          data: { usedAt: new Date() },
        });
        await transaction.emailVerificationToken.create({
          data: { userId: user.id, tokenHash, expiresAt },
        });
      });
      try {
        await emailProvider.send(emailVerificationMessage(user.email, token));
      } catch (error) {
        logger.error({ err: error }, "Login verification email could not be delivered.");
        await prisma.emailVerificationToken.updateMany({
          where: { tokenHash, usedAt: null },
          data: { usedAt: new Date() },
        });
        throw new AppError(503, "EMAIL_VERIFICATION_UNAVAILABLE", "The verification email could not be sent. Please try again.");
      }
      throw new AppError(403, "EMAIL_NOT_VERIFIED", "Please verify your email using the link just sent before logging in.");
    }
    await createSession(req, res, user.id);
    res.json({ data: safeUser(user) });
  };

  const verifyEmail: RequestHandler = async (req, res) => {
    const parsedInput = z.object({ token: z.string().min(32).max(128) }).strict().safeParse(req.query);
    if (!parsedInput.success) {
      res.redirect(302, emailVerificationRedirect("invalid"));
      return;
    }
    const input = parsedInput.data;
    const tokenHash = hashAuthToken(input.token);
    let sessionCreationStarted = false;
    try {
      const userId = await prisma.$transaction(async (transaction) => {
        const token = await transaction.emailVerificationToken.findUnique({
          where: { tokenHash },
          select: { id: true, userId: true, expiresAt: true, usedAt: true },
        });
        if (!token) throw new AppError(400, "EMAIL_VERIFICATION_INVALID", "This verification link is invalid.");
        if (token.usedAt) throw new AppError(409, "EMAIL_VERIFICATION_USED", "This verification link has already been used.");
        if (token.expiresAt <= new Date()) {
          throw new AppError(400, "EMAIL_VERIFICATION_EXPIRED", "This verification link has expired.");
        }
        const marked = await transaction.emailVerificationToken.updateMany({
          where: { id: token.id, usedAt: null, expiresAt: { gt: new Date() } },
          data: { usedAt: new Date() },
        });
        if (marked.count !== 1) {
          throw new AppError(409, "EMAIL_VERIFICATION_USED", "This verification link has already been used.");
        }
        await transaction.user.updateMany({
          where: { id: token.userId, emailVerifiedAt: null },
          data: { emailVerifiedAt: new Date() },
        });
        return token.userId;
      });
      sessionCreationStarted = true;
      await createSession(req, res, userId);
      res.redirect(302, new URL("/", env.FRONTEND_URL).toString());
    } catch (error) {
      if (error instanceof AppError) {
        const result = error.code === "EMAIL_VERIFICATION_EXPIRED"
          ? "expired"
          : error.code === "EMAIL_VERIFICATION_USED"
            ? "used"
            : error.code === "EMAIL_VERIFICATION_INVALID"
              ? "invalid"
              : null;
        if (result) {
          res.redirect(302, emailVerificationRedirect(result));
          return;
        }
      }

      const errorName = error instanceof Error ? error.name : "UnknownError";
      logger.error({ errorName }, "Email verification could not be completed.");
      res.redirect(302, emailVerificationRedirect(sessionCreationStarted ? "session_failed" : "unavailable"));
    }
  };

  const completeProfile: RequestHandler = async (req, res) => {
    requireTrustedOrigin(req);
    const userId = await getSessionUserId(req);
    if (!userId) throw new AppError(401, "UNAUTHORIZED", "Authentication is required.");
    const input = completeProfileSchema.parse(req.body);
    const user = await prisma.user.update({
      where: { id: userId },
      data: { phone: input.phone },
    });
    res.json({ data: safeUser(user) });
  };

  const me: RequestHandler = async (req, res) => {
    const userId = await getSessionUserId(req);
    if (!userId) throw new AppError(401, "UNAUTHORIZED", "Authentication is required.");
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new AppError(401, "UNAUTHORIZED", "Authentication is required.");
    res.json({ data: safeUser(user) });
  };

  const logout: RequestHandler = async (req, res) => {
    requireTrustedOrigin(req);
    await clearSession(req, res);
    res.json({ data: { loggedOut: true } });
  };

  const requestPasswordReset: RequestHandler = async (req, res) => {
    requireTrustedOrigin(req);
    const emailProvider = createEmailProvider();
    if (!emailProvider) {
      throw new AppError(503, "PASSWORD_RESET_UNAVAILABLE", "Password reset email is not configured.");
    }
    const { email } = passwordResetRequestSchema.parse(req.body);
    const user = await prisma.user.findUnique({ where: { email } });
    if (user) {
      const token = randomBytes(32).toString("base64url");
      const tokenHash = hashAuthToken(token);
      const expiresAt = new Date(Date.now() + 30 * 60 * 1000);
      await prisma.$transaction([
        prisma.passwordResetToken.updateMany({
          where: { userId: user.id, usedAt: null },
          data: { usedAt: new Date() },
        }),
        prisma.passwordResetToken.create({ data: { userId: user.id, tokenHash, expiresAt } }),
      ]);
      const resetUrl = new URL("/reset-password.html", env.FRONTEND_URL);
      resetUrl.hash = new URLSearchParams({ token }).toString();
      try {
        await emailProvider.send({
          to: email,
          subject: "Reset your Scarface EV password",
          text: `Use this link to reset your password. It expires in 30 minutes: ${resetUrl}`,
          html: `<p>Use this link to reset your password. It expires in 30 minutes:</p><p><a href="${escapeHtml(resetUrl.toString())}">Reset password</a></p>`,
        });
      } catch (error) {
        await prisma.passwordResetToken.updateMany({
          where: { tokenHash, usedAt: null },
          data: { usedAt: new Date() },
        });
        logger.error({ err: error }, "Password reset email could not be delivered.");
      }
    }
    res.status(202).json({ data: { accepted: true } });
  };

  const resetPassword: RequestHandler = async (req, res) => {
    requireTrustedOrigin(req);
    const input = passwordResetSchema.parse(req.body);
    const tokenHash = hashAuthToken(input.token);
    const passwordHash = await bcrypt.hash(input.password, 12);
    await prisma.$transaction(async (transaction) => {
      const token = await transaction.passwordResetToken.findUnique({
        where: { tokenHash },
        select: { id: true, userId: true, expiresAt: true, usedAt: true },
      });
      if (!token || token.usedAt || token.expiresAt <= new Date()) {
        throw new AppError(400, "INVALID_RESET_TOKEN", "This password reset link is invalid or has expired.");
      }
      const marked = await transaction.passwordResetToken.updateMany({
        where: { id: token.id, usedAt: null, expiresAt: { gt: new Date() } },
        data: { usedAt: new Date() },
      });
      if (marked.count !== 1) {
        throw new AppError(400, "INVALID_RESET_TOKEN", "This password reset link is invalid or has expired.");
      }
      await transaction.user.update({ where: { id: token.userId }, data: { passwordHash } });
      await transaction.passwordResetToken.updateMany({
        where: { userId: token.userId, usedAt: null },
        data: { usedAt: new Date() },
      });
      await transaction.authSession.updateMany({
        where: { userId: token.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    });
    await clearSession(req, res);
    res.json({ data: { passwordReset: true } });
  };

  const startOAuth = async (req: Request, res: Response, linkToUserId?: string): Promise<void> => {
    requireTrustedOAuthInitiator(req);
    const parsedProvider = providerSchema.safeParse(req.params.provider);
    if (!parsedProvider.success) throw new AppError(404, "OAUTH_PROVIDER_NOT_FOUND", "This sign-in provider is not supported.");
    const provider: OAuthProvider = parsedProvider.data;
    const transaction: OAuthTransaction = {
      state: randomBytes(32).toString("base64url"),
      codeVerifier: randomBytes(32).toString("base64url"),
      ...(provider === "github" ? {} : { nonce: randomBytes(32).toString("base64url") }),
      ...(linkToUserId ? { linkToUserId } : {}),
    };
    try {
      const authorizationUrl = await buildAuthorizationUrl(provider, transaction);
      setOAuthTransactionCookie(req, res, provider, transaction);
      res.redirect(302, authorizationUrl.toString());
    } catch (error) {
      if (error instanceof AppError) {
        res.redirect(302, loginRedirect(error.code === "OAUTH_NOT_CONFIGURED" ? "not_configured" : "failed"));
        return;
      }
      const errorName = error instanceof Error ? error.name : "UnknownError";
      logger.error({ provider, errorName }, "OAuth sign-in could not be started.");
      res.redirect(302, loginRedirect("failed"));
    }
  };

  const beginOAuth: RequestHandler = async (req, res) => startOAuth(req, res);

  const beginOAuthLink: RequestHandler = async (req, res) => {
    requireTrustedOrigin(req);
    const userId = await getSessionUserId(req);
    if (!userId) throw new AppError(401, "UNAUTHORIZED", "Authentication is required.");
    await startOAuth(req, res, userId);
  };

  const finishOAuth: RequestHandler = async (req, res) => {
    const parsedProvider = providerSchema.safeParse(req.params.provider);
    if (!parsedProvider.success) throw new AppError(404, "OAUTH_PROVIDER_NOT_FOUND", "This sign-in provider is not supported.");
    const provider: OAuthProvider = parsedProvider.data;
    const transaction = readOAuthTransaction(req, provider);
    clearOAuthTransactionCookie(req, res, provider);
    if (!transaction) {
      res.redirect(302, loginRedirect("expired"));
      return;
    }

    try {
      if (transaction.linkToUserId && await getSessionUserId(req) !== transaction.linkToUserId) {
        throw new AppError(401, "OAUTH_LINK_SESSION_EXPIRED", "Sign in again before linking this provider.");
      }
      const callbackUrl = callbackParameters(req);
      const profile = await completeAuthorization(provider, callbackUrl, transaction, appleProfileName(req.body?.user));
      const user = await resolveOAuthUser(
        provider,
        profile,
        transaction.linkToUserId ? { linkToUserId: transaction.linkToUserId } : {},
      );
      if (!transaction.linkToUserId) await createSession(req, res, user.id);
      const destination = user.phone ? "/" : "/complete-profile.html";
      res.redirect(302, new URL(destination, env.FRONTEND_URL).toString());
    } catch (error) {
      if (error instanceof AppError) {
        logger.warn({ provider, errorCode: error.code }, "OAuth sign-in was not completed.");
        const redirectError = error.code === "OAUTH_NOT_CONFIGURED"
          ? "not_configured"
          : error.code === "OAUTH_ACCOUNT_LINK_REQUIRED"
            ? "account_link_required"
            : error.code === "OAUTH_LINK_SESSION_EXPIRED"
              ? "link_session_expired"
              : error.code === "OAUTH_IDENTITY_ALREADY_LINKED"
                ? "identity_already_linked"
                : "failed";
        const linkProvider = ["account_link_required", "link_session_expired", "identity_already_linked"].includes(redirectError)
          ? provider
          : undefined;
        res.redirect(302, loginRedirect(redirectError, linkProvider));
        return;
      }
      const errorName = error instanceof Error ? error.name : "UnknownError";
      logger.error({ provider, errorName }, "OAuth sign-in failed unexpectedly.");
      res.redirect(302, loginRedirect("failed"));
    }
  };

  router.post("/register", credentialRateLimit, register);
  router.post("/login", credentialRateLimit, login);
  router.get("/verify-email", verifyEmail);
  router.get("/me", me);
  router.post("/logout", credentialRateLimit, logout);
  router.post("/profile/complete", credentialRateLimit, completeProfile);
  router.post("/password/forgot", resetRateLimit, requestPasswordReset);
  router.post("/password/reset", resetRateLimit, resetPassword);
  router.post("/oauth/:provider/link", oauthStartRateLimit, beginOAuthLink);
  router.get("/oauth/:provider", oauthStartRateLimit, beginOAuth);
  router.post("/oauth/:provider", oauthStartRateLimit, beginOAuth);
  router.get("/oauth/:provider/callback", finishOAuth);
  router.post("/oauth/:provider/callback", finishOAuth);
  return router;
}

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";
import { env } from "../src/config/env.js";

const database = vi.hoisted(() => ({
  user: {
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    updateMany: vi.fn(),
    delete: vi.fn(),
  },
  emailVerificationToken: {
    create: vi.fn(),
    findUnique: vi.fn(),
    updateMany: vi.fn(),
  },
  authSession: {
    create: vi.fn(),
    findUnique: vi.fn(),
    updateMany: vi.fn(),
  },
  $transaction: vi.fn(),
}));
const passwordHasher = vi.hoisted(() => ({
  hash: vi.fn(async (_password: string, _rounds: number) => "hashed-password"),
  compare: vi.fn(async (_password: string, _hash: string) => false),
}));
const googleSheetsWebhook = vi.hoisted(() => ({
  post: vi.fn(),
}));
const emailDelivery = vi.hoisted(() => ({
  createEmailProvider: vi.fn(),
  send: vi.fn(),
}));
const emailValidation = vi.hoisted(() => ({
  validateEmailAddress: vi.fn(),
}));

vi.mock("../src/database/prisma.js", () => ({ prisma: database, checkDatabase: vi.fn() }));
vi.mock("bcryptjs", () => ({
  default: passwordHasher,
}));
vi.mock("../src/modules/notifications/email-provider.js", () => ({
  createEmailProvider: emailDelivery.createEmailProvider,
}));
vi.mock("../src/modules/auth/email-validation.js", () => ({
  validateEmailAddress: emailValidation.validateEmailAddress,
}));

const registeredUser = {
  id: "c6204c65-eec4-4fd8-9dd4-2feb8fb44885",
  fullName: "Example Customer",
  email: "customer@gmail.com",
  emailVerifiedAt: null,
  phone: null,
  passwordHash: "hashed-password",
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
  updatedAt: new Date("2026-01-01T00:00:00.000Z"),
};
const validRegistration = {
  fullName: registeredUser.fullName,
  email: " CUSTOMER@GMAIL.COM ",
  phone: "+1 555 123 4567",
  password: "SecurePass123!",
  termsAccepted: true,
};

describe("authentication routes", () => {
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    vi.clearAllMocks();
    env.GOOGLE_SHEETS_WEBHOOK_URL = "";
    env.GOOGLE_SHEETS_SYNC_SECRET = "";
    emailDelivery.createEmailProvider.mockReturnValue({ send: emailDelivery.send });
    emailDelivery.send.mockResolvedValue("email-id");
    emailValidation.validateEmailAddress.mockResolvedValue({
      status: "deliverable",
      reason: "accepted_email",
      suggestedEmail: null,
    });
    googleSheetsWebhook.post.mockResolvedValue({ ok: true, status: 200 });
    vi.stubGlobal("fetch", googleSheetsWebhook.post);
    app = createApp({ checkDatabase: async () => undefined });
    database.user.findUnique.mockResolvedValue(null);
    database.user.create.mockResolvedValue(registeredUser);
    database.user.update.mockResolvedValue({ ...registeredUser, emailVerifiedAt: new Date() });
    database.user.delete.mockResolvedValue(registeredUser);
    database.emailVerificationToken.create.mockResolvedValue({});
    database.emailVerificationToken.updateMany.mockResolvedValue({ count: 1 });
    database.authSession.create.mockResolvedValue({});
    database.authSession.updateMany.mockResolvedValue({ count: 1 });
    database.$transaction.mockImplementation(async (callback) => callback(database));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it.each([
    ["invalid email", { ...validRegistration, email: "not-an-email" }, "email"],
    ["missing required fields", {}, "fullName"],
    ["invalid email domain format", { ...validRegistration, email: "customer@.com" }, "email"],
    ["invalid name", { ...validRegistration, fullName: "Example123" }, "fullName"],
    ["missing phone", { ...validRegistration, phone: undefined }, "phone"],
    ["invalid password", { ...validRegistration, password: "weak" }, "password"],
    ["password without a special character", { ...validRegistration, password: "SecurePass123" }, "password"],
  ])("rejects %s before creating a user", async (_case, body, field) => {
    const response = await request(app).post("/api/auth/register").send(body);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
    expect(response.body.error.fields.map((issue: { path: string }) => issue.path)).toContain(field);
    expect(database.user.create).not.toHaveBeenCalled();
  });

  it("requires terms acceptance and never returns the password hash", async () => {
    for (const termsAccepted of [undefined, false]) {
      const rejected = await request(app)
        .post("/api/auth/register")
        .send({ ...validRegistration, termsAccepted });

      expect(rejected.status).toBe(400);
      expect(rejected.body.error.fields.map((issue: { path: string }) => issue.path)).toContain("termsAccepted");
    }
    expect(database.user.create).not.toHaveBeenCalled();

    const response = await request(app).post("/api/auth/register").send(validRegistration);

    expect(response.status).toBe(201);
    expect(database.user.findUnique).toHaveBeenCalledWith({ where: { email: "customer@gmail.com" } });
    expect(emailValidation.validateEmailAddress).toHaveBeenCalledWith("customer@gmail.com");
    expect(database.user.create).toHaveBeenCalledWith({
      data: {
        fullName: "Example Customer",
        email: "customer@gmail.com",
        emailVerifiedAt: null,
        phone: "+1 555 123 4567",
        passwordHash: "hashed-password",
      },
    });
    expect(passwordHasher.hash).toHaveBeenCalledWith("SecurePass123!", 12);
    expect(response.body.data).not.toHaveProperty("passwordHash");
    expect(response.body.data.emailVerificationRequired).toBe(true);
    expect(database.emailVerificationToken.create).toHaveBeenCalledWith({
      data: {
        userId: registeredUser.id,
        tokenHash: expect.stringMatching(/^[a-f0-9]{64}$/),
        expiresAt: expect.any(Date),
      },
    });
    expect(emailDelivery.send).toHaveBeenCalledWith(expect.objectContaining({
      to: registeredUser.email,
      subject: "Verify your Scarface EV email address",
      text: expect.stringContaining("/api/auth/verify-email?token="),
    }));
    expect(response.headers["set-cookie"]).toBeUndefined();
    expect(database.authSession.create).not.toHaveBeenCalled();
  });

  it("shows a provider-confirmed undeliverable email error on the email field", async () => {
    emailValidation.validateEmailAddress.mockResolvedValue({
      status: "undeliverable",
      reason: "invalid_domain",
      suggestedEmail: "customer@gmail.com",
    });

    const response = await request(app).post("/api/auth/register").send(validRegistration);

    expect(response.status).toBe(422);
    expect(response.body.error.code).toBe("EMAIL_UNDELIVERABLE");
    expect(response.body.error.fields).toEqual([{
      path: "email",
      message: "Please check the spelling of your email address. Did you mean customer@gmail.com?",
    }]);
    expect(database.user.create).not.toHaveBeenCalled();
  });

  it.each(["uncertain", "unavailable"])("continues safely when Kickbox returns %s", async (status) => {
    emailValidation.validateEmailAddress.mockResolvedValue({
      status,
      reason: null,
      suggestedEmail: null,
    });

    const response = await request(app).post("/api/auth/register").send(validRegistration);

    expect(response.status).toBe(201);
    expect(response.body.data.emailValidationStatus).toBe(status);
    expect(emailDelivery.send).toHaveBeenCalledWith(expect.objectContaining({ to: registeredUser.email }));
  });

  it("does not create an account when verification email delivery is unavailable", async () => {
    emailDelivery.createEmailProvider.mockReturnValue(null);

    const response = await request(app).post("/api/auth/register").send(validRegistration);

    expect(response.status).toBe(503);
    expect(response.body.error.code).toBe("EMAIL_VERIFICATION_UNAVAILABLE");
    expect(database.user.create).not.toHaveBeenCalled();
  });

  it("removes the unverified account when its verification email cannot be delivered", async () => {
    emailDelivery.send.mockRejectedValue(new Error("delivery unavailable"));

    const response = await request(app).post("/api/auth/register").send(validRegistration);

    expect(response.status).toBe(503);
    expect(response.body.error.code).toBe("EMAIL_VERIFICATION_UNAVAILABLE");
    expect(database.user.delete).toHaveBeenCalledWith({ where: { id: registeredUser.id } });
    expect(database.authSession.create).not.toHaveBeenCalled();
  });

  it("verifies the token, creates a session, and authenticates the user after redirect", async () => {
    database.user.findUnique.mockResolvedValueOnce(null).mockResolvedValue(registeredUser);
    database.authSession.findUnique.mockResolvedValue({
      userId: registeredUser.id,
      expiresAt: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
      revokedAt: null,
    });
    const client = request.agent(app);
    const registration = await client.post("/api/auth/register").send(validRegistration);
    expect(registration.status).toBe(201);
    const sentEmail = emailDelivery.send.mock.calls[0]?.[0];
    if (!sentEmail) throw new Error("Expected a verification email.");
    const verificationLink = sentEmail.text.slice(sentEmail.text.lastIndexOf(" ") + 1);
    const token = new URL(verificationLink).searchParams.get("token");
    if (!token) throw new Error("Expected the verification link to contain a token.");

    database.emailVerificationToken.findUnique.mockResolvedValue({
      id: "verification-token-id",
      userId: registeredUser.id,
      expiresAt: new Date(Date.now() + 60_000),
      usedAt: null,
    });
    const response = await client.get("/api/auth/verify-email").query({ token });

    expect(response.status).toBe(302);
    expect(response.headers.location).toBe("http://localhost:5173/");
    const cookieHeaders = String(response.headers["set-cookie"] ?? "");
    expect(cookieHeaders).toContain("scarface_session=");
    expect(cookieHeaders).toContain("HttpOnly");
    expect(database.emailVerificationToken.findUnique).toHaveBeenCalledWith({
      where: { tokenHash: expect.stringMatching(/^[a-f0-9]{64}$/) },
      select: { id: true, userId: true, expiresAt: true, usedAt: true },
    });
    expect(database.emailVerificationToken.updateMany).toHaveBeenCalledWith({
      where: { id: "verification-token-id", usedAt: null, expiresAt: { gt: expect.any(Date) } },
      data: { usedAt: expect.any(Date) },
    });
    expect(database.user.updateMany).toHaveBeenCalledWith({
      where: { id: registeredUser.id, emailVerifiedAt: null },
      data: { emailVerifiedAt: expect.any(Date) },
    });
    expect(database.authSession.create).toHaveBeenCalledOnce();

    const currentUser = await client.get("/api/auth/me");
    expect(currentUser.status).toBe(200);
    expect(currentUser.body.data.id).toBe(registeredUser.id);
  });

  it("redirects to login with a clear result when session creation fails after verification", async () => {
    database.emailVerificationToken.findUnique.mockResolvedValue({
      id: "verification-token-id",
      userId: registeredUser.id,
      expiresAt: new Date(Date.now() + 60_000),
      usedAt: null,
    });
    database.authSession.create.mockRejectedValue(new Error("session store unavailable"));

    const response = await request(app)
      .get("/api/auth/verify-email")
      .query({ token: "a".repeat(43) });

    expect(response.status).toBe(302);
    expect(response.headers.location).toBe("http://localhost:5173/login.html?verification=session_failed");
    expect(response.headers["set-cookie"]).toBeUndefined();
    expect(database.user.updateMany).toHaveBeenCalledOnce();
  });

  it.each([
    ["invalid", null, "http://localhost:5173/login.html?verification=invalid"],
    ["expired", {
      id: "verification-token-id",
      userId: registeredUser.id,
      expiresAt: new Date(0),
      usedAt: null,
    }, "http://localhost:5173/login.html?verification=expired"],
    ["used", {
      id: "verification-token-id",
      userId: registeredUser.id,
      expiresAt: new Date(Date.now() + 60_000),
      usedAt: new Date(),
    }, "http://localhost:5173/login.html?verification=used"],
  ])("returns the existing login page for a %s verification token", async (_result, token, location) => {
    database.emailVerificationToken.findUnique.mockResolvedValue(token);

    const response = await request(app)
      .get("/api/auth/verify-email")
      .query({ token: "a".repeat(43) });

    expect(response.status).toBe(302);
    expect(response.headers.location).toBe(location);
    expect(database.authSession.create).not.toHaveBeenCalled();
  });

  it("sends only the registration fields required by Google Sheets after creating the user", async () => {
    env.GOOGLE_SHEETS_WEBHOOK_URL = "https://script.google.com/macros/s/test/exec";
    env.GOOGLE_SHEETS_SYNC_SECRET = "test-sync-secret";

    const response = await request(app).post("/api/auth/register").send(validRegistration);

    expect(response.status).toBe(201);
    expect(database.user.create).toHaveBeenCalledOnce();
    expect(googleSheetsWebhook.post).toHaveBeenCalledOnce();
    const createOrder = database.user.create.mock.invocationCallOrder[0];
    const webhookOrder = googleSheetsWebhook.post.mock.invocationCallOrder[0];
    expect(createOrder).toBeDefined();
    expect(webhookOrder).toBeDefined();
    if (createOrder === undefined || webhookOrder === undefined) {
      throw new Error("Expected user creation and webhook calls.");
    }
    expect(webhookOrder).toBeGreaterThan(createOrder);
    const webhookCall = googleSheetsWebhook.post.mock.calls[0];
    expect(webhookCall).toBeDefined();
    if (!webhookCall) throw new Error("Expected a Google Sheets webhook call.");
    const [url, options] = webhookCall;
    expect(url).toBe("https://script.google.com/macros/s/test/exec");
    expect(options).toMatchObject({
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        secret: "test-sync-secret",
        registeredAt: registeredUser.createdAt.toISOString(),
        fullName: "Example Customer",
        phone: "+1 555 123 4567",
        email: "customer@gmail.com",
      }),
    });
    expect(options.signal).toBeInstanceOf(AbortSignal);
  });

  it("keeps registration successful when Google Sheets is unavailable", async () => {
    env.GOOGLE_SHEETS_WEBHOOK_URL = "https://script.google.com/macros/s/test/exec";
    env.GOOGLE_SHEETS_SYNC_SECRET = "test-sync-secret";
    googleSheetsWebhook.post.mockRejectedValue(new Error("network unavailable"));

    const response = await request(app).post("/api/auth/register").send(validRegistration);

    expect(response.status).toBe(201);
    expect(response.body.data.email).toBe(registeredUser.email);
    expect(googleSheetsWebhook.post).toHaveBeenCalledOnce();
  });

  it("sends only the registration fields required by Google Sheets after creating the user", async () => {
    env.GOOGLE_SHEETS_WEBHOOK_URL = "https://script.google.com/macros/s/test/exec";
    env.GOOGLE_SHEETS_SYNC_SECRET = "test-sync-secret";

    const response = await request(app).post("/api/auth/register").send(validRegistration);

    expect(response.status).toBe(201);
    expect(database.user.create).toHaveBeenCalledOnce();
    expect(googleSheetsWebhook.post).toHaveBeenCalledOnce();
    const createOrder = database.user.create.mock.invocationCallOrder[0];
    const webhookOrder = googleSheetsWebhook.post.mock.invocationCallOrder[0];
    expect(createOrder).toBeDefined();
    expect(webhookOrder).toBeDefined();
    if (createOrder === undefined || webhookOrder === undefined) {
      throw new Error("Expected user creation and webhook calls.");
    }
    expect(webhookOrder).toBeGreaterThan(createOrder);
    const webhookCall = googleSheetsWebhook.post.mock.calls[0];
    expect(webhookCall).toBeDefined();
    if (!webhookCall) throw new Error("Expected a Google Sheets webhook call.");
    const [url, options] = webhookCall;
    expect(url).toBe("https://script.google.com/macros/s/test/exec");
    expect(options).toMatchObject({
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        secret: "test-sync-secret",
        registeredAt: registeredUser.createdAt.toISOString(),
        fullName: "Example Customer",
        phone: "+1 555 123 4567",
        email: "customer@gmail.com",
      }),
    });
    expect(options.signal).toBeInstanceOf(AbortSignal);
  });

  it("keeps registration successful when Google Sheets is unavailable", async () => {
    env.GOOGLE_SHEETS_WEBHOOK_URL = "https://script.google.com/macros/s/test/exec";
    env.GOOGLE_SHEETS_SYNC_SECRET = "test-sync-secret";
    googleSheetsWebhook.post.mockRejectedValue(new Error("network unavailable"));

    const response = await request(app).post("/api/auth/register").send(validRegistration);

    expect(response.status).toBe(201);
    expect(response.body.data.email).toBe(registeredUser.email);
    expect(googleSheetsWebhook.post).toHaveBeenCalledOnce();
  });

  it("rejects duplicate email addresses", async () => {
    env.GOOGLE_SHEETS_WEBHOOK_URL = "https://script.google.com/macros/s/test/exec";
    env.GOOGLE_SHEETS_SYNC_SECRET = "test-sync-secret";
    database.user.findUnique.mockResolvedValue(registeredUser);

    const response = await request(app).post("/api/auth/register").send(validRegistration);

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("EMAIL_EXISTS");
    expect(database.user.create).not.toHaveBeenCalled();
    expect(googleSheetsWebhook.post).not.toHaveBeenCalled();
  });

  it("creates a session for valid credentials and returns a safe user", async () => {
    database.user.findUnique.mockResolvedValue({ ...registeredUser, emailVerifiedAt: new Date() });
    passwordHasher.compare.mockResolvedValue(true);

    const response = await request(app)
      .post("/api/auth/login")
      .send({ email: "CUSTOMER@gmail.com", password: "SecurePass123" });

    expect(response.status).toBe(200);
    expect(response.body.data.email).toBe("customer@gmail.com");
    expect(response.body.data).not.toHaveProperty("passwordHash");
    expect(database.authSession.create).toHaveBeenCalledOnce();
    expect(response.headers["set-cookie"]).toBeDefined();
  });

  it("does not create a session when a manual account has not verified its email", async () => {
    database.user.findUnique.mockResolvedValue(registeredUser);
    passwordHasher.compare.mockResolvedValue(true);

    const response = await request(app)
      .post("/api/auth/login")
      .send({ email: "customer@example.com", password: "SecurePass123" });

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe("EMAIL_NOT_VERIFIED");
    expect(emailDelivery.send).toHaveBeenCalledWith(expect.objectContaining({ to: registeredUser.email }));
    expect(database.emailVerificationToken.updateMany).toHaveBeenCalledWith({
      where: { userId: registeredUser.id, usedAt: null },
      data: { usedAt: expect.any(Date) },
    });
    expect(database.authSession.create).not.toHaveBeenCalled();
  });

  it.each([
    ["incorrect password", registeredUser, false],
    ["unregistered email", null, false],
  ])("returns the same safe error for %s", async (_case, user, matches) => {
    database.user.findUnique.mockResolvedValue(user);
    passwordHasher.compare.mockResolvedValue(matches);

    const response = await request(app)
      .post("/api/auth/login")
      .send({ email: "customer@example.com", password: "incorrect" });

    expect(response.status).toBe(401);
    expect(response.body.error).toEqual({
      code: "INVALID_CREDENTIALS",
      message: "Email or password is incorrect.",
    });
    expect(database.authSession.create).not.toHaveBeenCalled();
  });

  it("persists authentication across requests and revokes the session on logout", async () => {
    const validSession = {
      userId: registeredUser.id,
      expiresAt: new Date(Date.now() + 60_000),
      revokedAt: null,
    };
    database.user.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValue({ ...registeredUser, emailVerifiedAt: new Date() });
    passwordHasher.compare.mockResolvedValue(true);
    database.authSession.findUnique.mockResolvedValue(validSession);
    const client = request.agent(app);

    const registration = await client.post("/api/auth/register").send(validRegistration);
    expect(registration.status).toBe(201);
    expect(database.authSession.create).not.toHaveBeenCalled();

    const login = await client.post("/api/auth/login").send({
      email: "customer@gmail.com",
      password: "SecurePass123",
    });
    expect(login.status).toBe(200);
    expect(database.authSession.create).toHaveBeenCalledOnce();

    const currentUser = await client.get("/api/auth/me");
    expect(currentUser.status).toBe(200);
    expect(currentUser.body.data.id).toBe(registeredUser.id);

    const logout = await client.post("/api/auth/logout").send({});
    expect(logout.status).toBe(200);
    expect(database.authSession.updateMany).toHaveBeenCalledOnce();

    const staleSession = await client.get("/api/auth/me");
    expect(staleSession.status).toBe(401);
  });

  it("rejects a missing session at the current-user endpoint", async () => {
    const response = await request(app).get("/api/auth/me");
    expect(response.status).toBe(401);
  });
});

import { z } from "zod";
import { env } from "../../config/env.js";
import { logger } from "../../config/logger.js";

export type EmailValidationStatus = "deliverable" | "undeliverable" | "uncertain" | "unavailable";

export interface EmailValidationResult {
  status: EmailValidationStatus;
  reason: string | null;
  suggestedEmail: string | null;
}

const emailSchema = z.string().trim().email().max(254);

function unavailable(reason: string | null = null): EmailValidationResult {
  return { status: "unavailable", reason, suggestedEmail: null };
}

export async function validateEmailAddress(email: string): Promise<EmailValidationResult> {
  if (!env.KICKBOX_API_KEY) return unavailable("not_configured");

  const url = new URL("https://api.kickbox.com/v2/verify");
  url.searchParams.set("email", email);
  url.searchParams.set("apikey", env.KICKBOX_API_KEY);
  url.searchParams.set("timeout", String(env.EMAIL_VALIDATION_TIMEOUT_MS));

  try {
    const response = await fetch(url, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(env.EMAIL_VALIDATION_TIMEOUT_MS),
    });
    if (!response.ok) {
      logger.warn({ status: response.status }, "Kickbox email validation returned an unsuccessful response.");
      return unavailable("provider_error");
    }

    const payload: unknown = await response.json();
    if (typeof payload !== "object" || payload === null) {
      logger.warn("Kickbox email validation returned an invalid response.");
      return unavailable("invalid_response");
    }

    const result = payload as Record<string, unknown>;
    if (result.success !== true || typeof result.result !== "string") {
      logger.warn("Kickbox email validation could not validate the address.");
      return unavailable("provider_error");
    }

    const suggestedEmail = typeof result.did_you_mean === "string" &&
      emailSchema.safeParse(result.did_you_mean).success
      ? result.did_you_mean
      : null;
    const reason = typeof result.reason === "string" ? result.reason.trim() || null : null;

    if (result.disposable === true) {
      return { status: "undeliverable", reason: "disposable", suggestedEmail };
    }
    if (result.result === "undeliverable") {
      return { status: "undeliverable", reason, suggestedEmail };
    }
    if (result.result === "deliverable") {
      return { status: "deliverable", reason, suggestedEmail };
    }
    if (result.result === "risky" || result.result === "unknown") {
      return { status: "uncertain", reason, suggestedEmail };
    }

    logger.warn("Kickbox email validation returned an unsupported result.");
    return unavailable("invalid_response");
  } catch (error) {
    const errorName = error instanceof Error ? error.name : "UnknownError";
    logger.warn({ errorName }, "Kickbox email validation is unavailable.");
    return unavailable("provider_unavailable");
  }
}

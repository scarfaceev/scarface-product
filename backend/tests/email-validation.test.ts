import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { env } from "../src/config/env.js";
import { validateEmailAddress } from "../src/modules/auth/email-validation.js";

const fetchMock = vi.fn();

vi.mock("../src/config/logger.js", () => ({
  logger: { warn: vi.fn() },
}));

function providerResponse(body: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  };
}

describe("Kickbox email validation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    env.KICKBOX_API_KEY = "test-only-key";
    env.EMAIL_VALIDATION_TIMEOUT_MS = 6_000;
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("uses the backend API key and maps deliverable addresses", async () => {
    fetchMock.mockResolvedValue(providerResponse({
      success: true,
      result: "deliverable",
      reason: "accepted_email",
      disposable: false,
    }));

    const result = await validateEmailAddress("person@example.test");

    expect(result).toEqual({
      status: "deliverable",
      reason: "accepted_email",
      suggestedEmail: null,
    });
    const [url, options] = fetchMock.mock.calls[0] ?? [];
    expect(url.searchParams.get("email")).toBe("person@example.test");
    expect(url.searchParams.get("apikey")).toBe("test-only-key");
    expect(options.signal).toBeInstanceOf(AbortSignal);
  });

  it("reports invalid domains and safe spelling suggestions", async () => {
    fetchMock.mockResolvedValue(providerResponse({
      success: true,
      result: "undeliverable",
      reason: "invalid_domain",
      did_you_mean: "person@example.test",
      disposable: false,
    }));

    await expect(validateEmailAddress("person@exampel.test")).resolves.toEqual({
      status: "undeliverable",
      reason: "invalid_domain",
      suggestedEmail: "person@example.test",
    });
  });

  it("treats disposable addresses as undeliverable", async () => {
    fetchMock.mockResolvedValue(providerResponse({
      success: true,
      result: "risky",
      reason: "accepted_email",
      disposable: true,
    }));

    await expect(validateEmailAddress("person@example.test")).resolves.toMatchObject({
      status: "undeliverable",
      reason: "disposable",
    });
  });

  it.each(["risky", "unknown"])("preserves %s results as uncertain", async (result) => {
    fetchMock.mockResolvedValue(providerResponse({ success: true, result, reason: "no_connect" }));

    await expect(validateEmailAddress("person@example.test")).resolves.toMatchObject({
      status: "uncertain",
      reason: "no_connect",
    });
  });

  it("fails open with an explicit unavailable result when the provider times out", async () => {
    fetchMock.mockRejectedValue(new Error("provider timeout"));

    await expect(validateEmailAddress("person@example.test")).resolves.toMatchObject({
      status: "unavailable",
      reason: "provider_unavailable",
    });
  });

  it("does not call Kickbox when no server-side API key is configured", async () => {
    env.KICKBOX_API_KEY = "";

    await expect(validateEmailAddress("person@example.test")).resolves.toMatchObject({
      status: "unavailable",
      reason: "not_configured",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

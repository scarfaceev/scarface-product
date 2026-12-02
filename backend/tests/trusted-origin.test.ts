import { describe, expect, it, vi } from "vitest";

vi.mock("../src/config/env.js", () => ({
  env: {
    NODE_ENV: "production",
    FRONTEND_URL: "https://scarfaceev-frontend.vercel.app",
    CORS_ORIGINS: ["https://admin.scarfaceev.example"],
  },
}));

import { isTrustedOrigin } from "../src/utils/trusted-origin.js";

describe("isTrustedOrigin", () => {
  it("allows the configured production frontend origin", () => {
    expect(isTrustedOrigin("https://scarfaceev-frontend.vercel.app")).toBe(true);
  });

  it("allows explicitly configured CORS origins", () => {
    expect(isTrustedOrigin("https://admin.scarfaceev.example")).toBe(true);
  });

  it.each([
    "https://scarfaceev.in",
    "https://scarfaceev.com",
    "https://www.scarfaceev.com",
  ])("allows the production frontend origin %s", (origin) => {
    expect(isTrustedOrigin(origin)).toBe(true);
  });

  it("allows ScarfaceEV Vercel Preview deployments", () => {
    expect(isTrustedOrigin("https://scarfaceev-frontend-dqjjb1s4k-scarface19.vercel.app")).toBe(true);
  });

  it.each([
    ["an unrelated Vercel project", "https://another-project-dqjjb1s4k-scarface19.vercel.app"],
    ["an unverified Vercel team suffix", "https://scarfaceev-frontend-dqjjb1s4k-unverified.vercel.app"],
    ["an unrelated website", "https://untrusted.example"],
    ["an HTTP Preview origin", "http://scarfaceev-frontend-dqjjb1s4k-scarface19.vercel.app"],
    ["a Preview origin with a custom port", "https://scarfaceev-frontend-dqjjb1s4k-scarface19.vercel.app:8443"],
    ["a Preview origin containing credentials", "https://user:password@scarfaceev-frontend-dqjjb1s4k-scarface19.vercel.app"],
    ["a Preview URL containing a path", "https://scarfaceev-frontend-dqjjb1s4k-scarface19.vercel.app/register"],
    ["a malformed origin", "not a valid URL"],
  ])("rejects %s", (_description, origin) => {
    expect(isTrustedOrigin(origin)).toBe(false);
  });
});

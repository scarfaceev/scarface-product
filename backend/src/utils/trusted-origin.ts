
import { env } from "../config/env.js";

// Only ScarfaceEV's Vercel project deployment URLs are accepted.
const previewHostnamePattern =
  /^(?:scarfaceev-frontend|scarface-product)-[a-z0-9]+-scarface19\.vercel\.app$/;
const productionFrontendOrigins = new Set([
  "https://scarfaceev.in",
  "https://scarfaceev.com",
  "https://www.scarfaceev.com",
]);

function parseOrigin(value: string): URL | null {
  try {
    const url = new URL(value);

    if (
      !["http:", "https:"].includes(url.protocol) ||
      !url.hostname ||
      url.username ||
      url.password ||
      url.pathname !== "/" ||
      url.search ||
      url.hash
    ) {
      return null;
    }

    return url;
  } catch {
    return null;
  }
}

function configuredOriginMatches(
  origin: string,
  configuredOrigin: string,
): boolean {
  const parsedOrigin = parseOrigin(origin);
  const parsedConfiguredOrigin = parseOrigin(configuredOrigin);

  return (
    parsedOrigin !== null &&
    parsedConfiguredOrigin !== null &&
    origin === parsedOrigin.origin &&
    parsedOrigin.origin === parsedConfiguredOrigin.origin
  );
}

export function isTrustedOrigin(origin: string): boolean {
  const parsedOrigin = parseOrigin(origin);

  if (!parsedOrigin || origin !== parsedOrigin.origin) {
    return false;
  }

  // Automatically trust HTTPS deployments from our ScarfaceEV
  // Vercel project, including deployments with changing IDs.
  if (
    parsedOrigin.protocol === "https:" &&
    parsedOrigin.port === "" &&
    previewHostnamePattern.test(parsedOrigin.hostname)
  ) {
    return true;
  }

  if (
    env.NODE_ENV === "production" &&
    productionFrontendOrigins.has(parsedOrigin.origin)
  ) {
    return true;
  }

  // Allow localhost only during local development/testing.
  if (env.NODE_ENV !== "production" && 
      ["localhost", "127.0.0.1"].includes(parsedOrigin.hostname)) {
    return true;
  }

  // Production and explicitly configured development origins.
  return [env.FRONTEND_URL, ...env.CORS_ORIGINS].some(
    (configuredOrigin) =>
      configuredOriginMatches(origin, configuredOrigin),
  );
}

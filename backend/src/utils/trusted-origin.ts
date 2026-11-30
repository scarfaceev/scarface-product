import { env } from "../config/env.js";

const previewHostnamePattern = /^scarfaceev-frontend-[a-z0-9]+-scarface19\.vercel\.app$/;

function parseOrigin(value: string): URL | null {
  try {
    const url = new URL(value);
    if ((url.protocol !== "http:" && url.protocol !== "https:") ||
      !url.hostname ||
      url.username ||
      url.password ||
      url.pathname !== "/" ||
      url.search ||
      url.hash) {
      return null;
    }
    return url;
  } catch {
    return null;
  }
}

function configuredOriginMatches(origin: string, configuredOrigin: string): boolean {
  const parsedOrigin = parseOrigin(origin);
  const parsedConfiguredOrigin = parseOrigin(configuredOrigin);
  return parsedOrigin !== null &&
    parsedConfiguredOrigin !== null &&
    origin === parsedOrigin.origin &&
    parsedOrigin.origin === parsedConfiguredOrigin.origin;
}

export function isTrustedOrigin(origin: string): boolean {
  const parsedOrigin = parseOrigin(origin);
  if (!parsedOrigin || origin !== parsedOrigin.origin) return false;

  if (previewHostnamePattern.test(parsedOrigin.hostname)) {
    return parsedOrigin.protocol === "https:" && parsedOrigin.port === "";
  }

  return [env.FRONTEND_URL, ...env.CORS_ORIGINS]
    .some((configuredOrigin) => configuredOriginMatches(origin, configuredOrigin));
}

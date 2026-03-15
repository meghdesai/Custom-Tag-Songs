import { z } from "zod";

const spotifyEnvSchema = z.object({
  SPOTIFY_CLIENT_ID: z.string().min(1, "Missing SPOTIFY_CLIENT_ID"),
  SPOTIFY_REDIRECT_URI: z.string().url("SPOTIFY_REDIRECT_URI must be a valid URL"),
  SPOTIFY_SCOPES: z.string().min(1, "Missing SPOTIFY_SCOPES"),
  APP_URL: z.string().url("APP_URL must be a valid URL"),
});

const aiEnvSchema = z.object({
  provider: z.enum(["generic", "openrouter"]),
  baseUrl: z.string().url(),
  apiKey: z.string().min(1),
  model: z.string().min(1),
  appUrl: z.string().url().optional(),
  openRouterAppName: z.string().min(1).optional(),
});

export function getSpotifyEnv() {
  return spotifyEnvSchema.parse({
    SPOTIFY_CLIENT_ID: process.env.SPOTIFY_CLIENT_ID,
    SPOTIFY_REDIRECT_URI: process.env.SPOTIFY_REDIRECT_URI,
    SPOTIFY_SCOPES: process.env.SPOTIFY_SCOPES,
    APP_URL: process.env.APP_URL,
  });
}

export function getOptionalAppUrl() {
  const value = process.env.APP_URL?.trim();
  return value ? value : null;
}

export function getOptionalAiEnv() {
  const explicitBaseUrl = process.env.LLM_BASE_URL?.trim();
  const explicitApiKey = process.env.LLM_API_KEY?.trim();
  const explicitModel = process.env.LLM_MODEL?.trim();
  const openRouterApiKey = process.env.OPENROUTER_API_KEY?.trim();
  const openRouterModel = process.env.OPENROUTER_MODEL?.trim();
  const selectedBaseUrl = explicitBaseUrl || (openRouterApiKey ? "https://openrouter.ai/api/v1" : "");
  const selectedApiKey = explicitApiKey || openRouterApiKey || "";
  const selectedModel = explicitModel || openRouterModel || "";
  const provider =
    selectedBaseUrl.includes("openrouter.ai") || (!explicitApiKey && Boolean(openRouterApiKey))
      ? "openrouter"
      : "generic";

  const parsed = aiEnvSchema.safeParse({
    provider,
    baseUrl: selectedBaseUrl,
    apiKey: selectedApiKey,
    model: selectedModel,
    appUrl: process.env.APP_URL?.trim() || undefined,
    openRouterAppName: process.env.OPENROUTER_APP_NAME?.trim() || "TagTunes",
  });

  return parsed.success ? parsed.data : null;
}

export function getAiConfigSummary() {
  const env = getOptionalAiEnv();

  return {
    configured: Boolean(env),
    provider: env?.provider ?? null,
    model: env?.model ?? null,
    baseUrl: env?.baseUrl ?? null,
  };
}

export function isSecureCookie() {
  return process.env.NODE_ENV === "production";
}

export const SESSION_COOKIE_NAME = "tagtunes_session";
export const SPOTIFY_PKCE_COOKIE_NAME = "tagtunes_spotify_pkce";
export const SPOTIFY_STATE_COOKIE_NAME = "tagtunes_spotify_state";

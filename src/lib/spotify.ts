import crypto from "node:crypto";

import { SpotifyAccount } from "@prisma/client";

import { db } from "@/lib/db";
import { getSpotifyEnv, SPOTIFY_PKCE_COOKIE_NAME, SPOTIFY_STATE_COOKIE_NAME } from "@/lib/env";
import { sleep } from "@/lib/utils";

const SPOTIFY_ACCOUNTS_URL = "https://accounts.spotify.com";
const SPOTIFY_API_URL = "https://api.spotify.com/v1";

export type SpotifyTokens = {
  access_token: string;
  token_type: string;
  scope: string;
  expires_in: number;
  refresh_token?: string;
};

export type SpotifyProfile = {
  id: string;
  display_name: string;
  email?: string;
  country?: string;
  images?: Array<{ url: string }>;
};

export type SpotifyPaging<T> = {
  href: string;
  items: T[];
  limit: number;
  next: string | null;
  offset: number;
  previous: string | null;
  total: number;
};

export type SpotifySavedTrackItem = {
  added_at: string;
  track: SpotifyTrack;
};

export type SpotifyPlaylist = {
  id: string;
  name: string;
  snapshot_id: string | null;
  collaborative?: boolean;
  public?: boolean | null;
  owner: {
    id: string;
    display_name?: string;
  };
  images?: Array<{ url: string }>;
  items?: {
    total: number;
  };
  tracks?: {
    total: number;
  };
};

export type SpotifyPlaylistTrackItem = {
  added_at?: string;
  item?: SpotifyTrack | null;
  track?: SpotifyTrack | null;
};

export type SpotifyTrack = {
  id: string;
  uri: string;
  type?: string;
  name: string;
  duration_ms: number;
  preview_url: string | null;
  explicit: boolean;
  popularity?: number;
  disc_number?: number;
  track_number?: number;
  album: {
    id: string | null;
    name: string;
    images?: Array<{ url: string }>;
    release_date?: string;
    release_date_precision?: string;
  };
  artists: Array<{
    id: string | null;
    name: string;
  }>;
};


export function generatePkceVerifier() {
  return crypto.randomBytes(64).toString("base64url");
}

export function generatePkceChallenge(verifier: string) {
  return crypto.createHash("sha256").update(verifier).digest("base64url");
}

export function generateOpaqueState() {
  return crypto.randomBytes(24).toString("hex");
}

function spotifyTokenUrl() {
  return `${SPOTIFY_ACCOUNTS_URL}/api/token`;
}

function spotifyAuthorizeUrl() {
  return `${SPOTIFY_ACCOUNTS_URL}/authorize`;
}

export function buildSpotifyAuthorizeUrl(state: string, challenge: string) {
  const env = getSpotifyEnv();
  const url = new URL(spotifyAuthorizeUrl());
  url.searchParams.set("client_id", env.SPOTIFY_CLIENT_ID);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("redirect_uri", env.SPOTIFY_REDIRECT_URI);
  url.searchParams.set("scope", env.SPOTIFY_SCOPES);
  url.searchParams.set("code_challenge_method", "S256");
  url.searchParams.set("code_challenge", challenge);
  url.searchParams.set("state", state);
  return url.toString();
}

async function tokenRequest(body: URLSearchParams) {
  const response = await fetch(spotifyTokenUrl(), {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body,
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Spotify token request failed: ${response.status} ${errorText}`);
  }

  return (await response.json()) as SpotifyTokens;
}

export async function exchangeSpotifyCode(code: string, verifier: string) {
  const env = getSpotifyEnv();
  const body = new URLSearchParams({
    client_id: env.SPOTIFY_CLIENT_ID,
    grant_type: "authorization_code",
    code,
    redirect_uri: env.SPOTIFY_REDIRECT_URI,
    code_verifier: verifier,
  });

  return tokenRequest(body);
}

export async function refreshSpotifyAccount(userId: string) {
  const env = getSpotifyEnv();
  const account = await db.spotifyAccount.findUnique({
    where: {
      userId,
    },
  });

  if (!account) {
    throw new Error("Spotify account not found.");
  }

  const body = new URLSearchParams({
    client_id: env.SPOTIFY_CLIENT_ID,
    grant_type: "refresh_token",
    refresh_token: account.refreshToken,
  });

  const tokens = await tokenRequest(body);
  const expiresAt = new Date(Date.now() + tokens.expires_in * 1000);

  return db.spotifyAccount.update({
    where: {
      id: account.id,
    },
    data: {
      accessToken: tokens.access_token,
      refreshToken: tokens.refresh_token ?? account.refreshToken,
      expiresAt,
      tokenType: tokens.token_type,
      scope: tokens.scope || account.scope,
    },
  });
}

export async function fetchSpotifyProfile(accessToken: string) {
  const response = await fetch(`${SPOTIFY_API_URL}/me`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch Spotify profile: ${response.status}`);
  }

  return (await response.json()) as SpotifyProfile;
}

export async function upsertSpotifyUser(tokens: SpotifyTokens, profile: SpotifyProfile) {
  const expiresAt = new Date(Date.now() + tokens.expires_in * 1000);

  const user = await db.user.upsert({
    where: {
      spotifyUserId: profile.id,
    },
    update: {
      displayName: profile.display_name ?? "Spotify User",
      email: profile.email ?? null,
      country: profile.country ?? null,
      imageUrl: profile.images?.[0]?.url ?? null,
    },
    create: {
      spotifyUserId: profile.id,
      displayName: profile.display_name ?? "Spotify User",
      email: profile.email ?? null,
      country: profile.country ?? null,
      imageUrl: profile.images?.[0]?.url ?? null,
    },
  });

  await db.spotifyAccount.upsert({
    where: {
      userId: user.id,
    },
    update: {
      accessToken: tokens.access_token,
      refreshToken: tokens.refresh_token ?? "",
      expiresAt,
      tokenType: tokens.token_type,
      scope: tokens.scope,
    },
    create: {
      userId: user.id,
      accessToken: tokens.access_token,
      refreshToken: tokens.refresh_token ?? "",
      expiresAt,
      tokenType: tokens.token_type,
      scope: tokens.scope,
    },
  });

  return user;
}

async function getFreshSpotifyAccount(userId: string) {
  const account = await db.spotifyAccount.findUnique({
    where: {
      userId,
    },
  });

  if (!account) {
    throw new Error("Spotify is not connected.");
  }

  if (account.expiresAt.getTime() <= Date.now() + 60_000) {
    return refreshSpotifyAccount(userId);
  }

  return account;
}

function spotifyApiUrl(pathOrUrl: string) {
  if (pathOrUrl.startsWith("http://") || pathOrUrl.startsWith("https://")) {
    return pathOrUrl;
  }

  return `${SPOTIFY_API_URL}${pathOrUrl.startsWith("/") ? pathOrUrl : `/${pathOrUrl}`}`;
}

async function requestWithAccessToken<T>(
  account: SpotifyAccount,
  pathOrUrl: string,
  init: RequestInit = {},
  retries = 0,
): Promise<T> {
  const response = await fetch(spotifyApiUrl(pathOrUrl), {
    ...init,
    headers: {
      Authorization: `Bearer ${account.accessToken}`,
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
    cache: "no-store",
  });

  if (response.status === 429 && retries < 5) {
    const retryAfterHeader = response.headers.get("Retry-After");
    const retryAfterMs = retryAfterHeader ? Number(retryAfterHeader) * 1000 : 1000 * 2 ** retries;
    await sleep(retryAfterMs);
    return requestWithAccessToken(account, pathOrUrl, init, retries + 1);
  }

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Spotify API error ${response.status}: ${errorText}`);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

export async function spotifyApiRequest<T>(userId: string, pathOrUrl: string, init: RequestInit = {}) {
  let account = await getFreshSpotifyAccount(userId);

  try {
    return await requestWithAccessToken<T>(account, pathOrUrl, init);
  } catch (error) {
    const message = error instanceof Error ? error.message : "";

    if (!message.includes("Spotify API error 401")) {
      throw error;
    }

    account = await refreshSpotifyAccount(userId);
    return requestWithAccessToken<T>(account, pathOrUrl, init);
  }
}

export async function fetchAllSpotifyPages<T>(userId: string, initialPath: string) {
  const items: T[] = [];
  let nextPath: string | null = initialPath;

  while (nextPath) {
    const page: SpotifyPaging<T> = await spotifyApiRequest<SpotifyPaging<T>>(userId, nextPath);
    items.push(...page.items);
    nextPath = page.next;
  }

  return items;
}

export function spotifyPkceCookieConfig() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: false,
    path: "/",
    maxAge: 60 * 10,
  };
}

export { SPOTIFY_PKCE_COOKIE_NAME, SPOTIFY_STATE_COOKIE_NAME };

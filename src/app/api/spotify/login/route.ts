import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { getSpotifyEnv, isSecureCookie } from "@/lib/env";
import {
  buildSpotifyAuthorizeUrl,
  generateOpaqueState,
  generatePkceChallenge,
  generatePkceVerifier,
  SPOTIFY_PKCE_COOKIE_NAME,
  SPOTIFY_STATE_COOKIE_NAME,
} from "@/lib/spotify";

export async function GET() {
  try {
    getSpotifyEnv();
  } catch (error) {
    return Response.json(
      {
        error: error instanceof Error ? error.message : "Spotify env vars are not configured.",
      },
      { status: 500 },
    );
  }

  const verifier = generatePkceVerifier();
  const state = generateOpaqueState();
  const challenge = generatePkceChallenge(verifier);
  const cookieStore = await cookies();

  cookieStore.set(SPOTIFY_PKCE_COOKIE_NAME, verifier, {
    httpOnly: true,
    sameSite: "lax",
    secure: isSecureCookie(),
    path: "/",
    maxAge: 60 * 10,
  });

  cookieStore.set(SPOTIFY_STATE_COOKIE_NAME, state, {
    httpOnly: true,
    sameSite: "lax",
    secure: isSecureCookie(),
    path: "/",
    maxAge: 60 * 10,
  });

  return NextResponse.redirect(buildSpotifyAuthorizeUrl(state, challenge));
}

import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";

import { createSession } from "@/lib/session";
import {
  exchangeSpotifyCode,
  fetchSpotifyProfile,
  SPOTIFY_PKCE_COOKIE_NAME,
  SPOTIFY_STATE_COOKIE_NAME,
  upsertSpotifyUser,
} from "@/lib/spotify";

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const error = url.searchParams.get("error");
  const cookieStore = await cookies();

  if (error) {
    return NextResponse.redirect(new URL(`/?error=${encodeURIComponent(error)}`, request.url));
  }

  if (!code || !state) {
    return NextResponse.redirect(new URL("/?error=missing_callback_params", request.url));
  }

  const storedVerifier = cookieStore.get(SPOTIFY_PKCE_COOKIE_NAME)?.value;
  const storedState = cookieStore.get(SPOTIFY_STATE_COOKIE_NAME)?.value;

  if (!storedVerifier || !storedState || storedState !== state) {
    return NextResponse.redirect(new URL("/?error=invalid_oauth_state", request.url));
  }

  try {
    const tokens = await exchangeSpotifyCode(code, storedVerifier);
    const profile = await fetchSpotifyProfile(tokens.access_token);
    const user = await upsertSpotifyUser(tokens, profile);

    await createSession(user.id);
  } catch (callbackError) {
    const message = callbackError instanceof Error ? callbackError.message : "spotify_callback_failed";
    return NextResponse.redirect(new URL(`/?error=${encodeURIComponent(message)}`, request.url));
  } finally {
    cookieStore.delete(SPOTIFY_PKCE_COOKIE_NAME);
    cookieStore.delete(SPOTIFY_STATE_COOKIE_NAME);
  }

  return NextResponse.redirect(new URL("/dashboard", request.url));
}

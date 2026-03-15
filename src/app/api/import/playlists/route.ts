import { listSpotifyPlaylists } from "@/lib/spotify-import";
import { getCurrentUser } from "@/lib/session";
import { jsonError } from "@/lib/utils";

export async function GET() {
  const user = await getCurrentUser();

  if (!user) {
    return jsonError("Not authenticated.", 401);
  }

  try {
    const playlists = await listSpotifyPlaylists(user.id);
    return Response.json({ playlists });
  } catch (error) {
    return jsonError(
      error instanceof Error ? error.message : "Failed to load playlists.",
      500,
    );
  }
}

import { importSpotifyPlaylist } from "@/lib/spotify-import";
import { getCurrentUser } from "@/lib/session";
import { jsonError } from "@/lib/utils";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();

  if (!user) {
    return jsonError("Not authenticated.", 401);
  }

  const { id } = await params;

  try {
    const result = await importSpotifyPlaylist(user.id, id);
    return Response.json(result);
  } catch (error) {
    return jsonError(
      error instanceof Error ? error.message : "Failed to import playlist.",
      500,
    );
  }
}

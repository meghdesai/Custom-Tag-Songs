import { importSavedTracks } from "@/lib/spotify-import";
import { getCurrentUser } from "@/lib/session";
import { jsonError } from "@/lib/utils";

export async function POST() {
  const user = await getCurrentUser();

  if (!user) {
    return jsonError("Not authenticated.", 401);
  }

  try {
    const result = await importSavedTracks(user.id);
    return Response.json(result);
  } catch (error) {
    return jsonError(
      error instanceof Error ? error.message : "Failed to import saved tracks.",
      500,
    );
  }
}

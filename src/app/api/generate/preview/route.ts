import { parsePromptWithAi } from "@/lib/ai";
import { getRankingCandidates } from "@/lib/queries";
import { rankTracks } from "@/lib/ranking";
import { getCurrentUser } from "@/lib/session";
import { previewRequestSchema } from "@/lib/schemas";
import { jsonError } from "@/lib/utils";

export async function POST(request: Request) {
  const user = await getCurrentUser();

  if (!user) {
    return jsonError("Not authenticated.", 401);
  }

  let payload: unknown;

  try {
    payload = await request.json();
  } catch {
    return jsonError("Invalid JSON body.");
  }

  const parsed = previewRequestSchema.safeParse(payload);
  if (!parsed.success) {
    return jsonError("Invalid preview payload.", 400, parsed.error.flatten());
  }

  try {
    const parserResult = parsed.data.parsedQuery
      ? {
          parsedQuery: parsed.data.parsedQuery,
          parserMode: "client" as const,
          provider: "client" as const,
          memoryApplied: false,
          warning: null,
        }
      : await parsePromptWithAi(parsed.data.prompt, user.id);

    const candidates = await getRankingCandidates(user.id);
    const ranked = rankTracks(
      candidates.map((track) => ({
        id: track.id,
        spotifyUri: track.spotifyUri,
        title: track.title,
        language: track.language,
        note: track.noteEntries[0]?.note ?? null,
        year: track.album?.releaseYear ?? null,
        album: track.album?.title ?? null,
        artists: track.artists.map((entry) => entry.artist.name),
        tags: track.tags.map((entry) => entry.tag.name),
      })),
      parserResult.parsedQuery,
    );

    return Response.json({
      ...parserResult,
      results: ranked,
    });
  } catch (error) {
    return jsonError(
      error instanceof Error ? error.message : "Failed to preview the playlist.",
      500,
    );
  }
}

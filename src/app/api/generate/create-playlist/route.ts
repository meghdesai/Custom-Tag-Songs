import { db } from "@/lib/db";
import { spotifyApiRequest } from "@/lib/spotify";
import { getCurrentUser } from "@/lib/session";
import { createPlaylistSchema } from "@/lib/schemas";
import { jsonError } from "@/lib/utils";

type SpotifyCreatedPlaylist = {
  id: string;
  external_urls?: {
    spotify?: string;
  };
};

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

  const parsed = createPlaylistSchema.safeParse(payload);
  if (!parsed.success) {
    return jsonError("Invalid create playlist payload.", 400, parsed.error.flatten());
  }

  const tracks = await db.track.findMany({
    where: {
      id: {
        in: parsed.data.trackIds,
      },
      OR: [
        {
          savedByUsers: {
            some: {
              userId: user.id,
            },
          },
        },
        {
          playlistImports: {
            some: {
              playlistImport: {
                userId: user.id,
              },
            },
          },
        },
      ],
    },
    select: {
      id: true,
      spotifyUri: true,
    },
  });

  if (tracks.length !== parsed.data.trackIds.length) {
    return jsonError("One or more selected tracks are unavailable.", 404);
  }

  try {
    const createdPlaylist = await spotifyApiRequest<SpotifyCreatedPlaylist>(
      user.id,
      "/me/playlists",
      {
        method: "POST",
        body: JSON.stringify({
          name: parsed.data.name,
          public: false,
          description: `Created by TagTunes from prompt: ${parsed.data.prompt}`,
        }),
      },
    );

    const orderedUris = parsed.data.trackIds
      .map((trackId) => tracks.find((track) => track.id === trackId))
      .filter((track): track is { id: string; spotifyUri: string } => Boolean(track))
      .map((track) => track.spotifyUri);

    for (let index = 0; index < orderedUris.length; index += 100) {
      await spotifyApiRequest(
        user.id,
        `/playlists/${createdPlaylist.id}/items`,
        {
          method: "POST",
          body: JSON.stringify({
            uris: orderedUris.slice(index, index + 100),
          }),
        },
      );
    }

    const saved = await db.generatedPlaylist.create({
      data: {
        userId: user.id,
        name: parsed.data.name,
        prompt: parsed.data.prompt,
        parsedJson: JSON.stringify(parsed.data.parsedQuery),
        spotifyPlaylistId: createdPlaylist.id,
        spotifyPlaylistUrl:
          createdPlaylist.external_urls?.spotify ??
          `https://open.spotify.com/playlist/${createdPlaylist.id}`,
      },
    });

    return Response.json({
      ok: true,
      playlistId: saved.spotifyPlaylistId,
      playlistUrl: saved.spotifyPlaylistUrl,
      generatedPlaylistId: saved.id,
    });
  } catch (error) {
    return jsonError(
      error instanceof Error ? error.message : "Failed to create the Spotify playlist.",
      500,
    );
  }
}

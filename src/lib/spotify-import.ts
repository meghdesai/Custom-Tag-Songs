import type { Prisma } from "@prisma/client";

import { db } from "@/lib/db";
import { extractYear } from "@/lib/utils";
import {
  fetchAllSpotifyPages,
  type SpotifyPlaylist,
  type SpotifyPlaylistTrackItem,
  type SpotifySavedTrackItem,
  type SpotifyTrack,
} from "@/lib/spotify";

function getPlaylistItemTrack(item: SpotifyPlaylistTrackItem) {
  const candidate = item.item ?? item.track;

  if (!candidate?.id) {
    return null;
  }

  if (candidate.type && candidate.type !== "track") {
    return null;
  }

  return candidate;
}

async function upsertTrackGraph(tx: Prisma.TransactionClient, track: SpotifyTrack) {
  const album = track.album?.id
    ? await tx.album.upsert({
        where: {
          spotifyAlbumId: track.album.id,
        },
        update: {
          title: track.album.name,
          imageUrl: track.album.images?.[0]?.url ?? null,
          releaseDate: track.album.release_date ?? null,
          releaseYear: extractYear(track.album.release_date),
        },
        create: {
          spotifyAlbumId: track.album.id,
          title: track.album.name,
          imageUrl: track.album.images?.[0]?.url ?? null,
          releaseDate: track.album.release_date ?? null,
          releaseYear: extractYear(track.album.release_date),
        },
      })
    : null;

  const savedTrack = await tx.track.upsert({
    where: {
      spotifyTrackId: track.id,
    },
    update: {
      spotifyUri: track.uri,
      title: track.name,
      durationMs: track.duration_ms,
      previewUrl: track.preview_url,
      explicit: track.explicit,
      popularity: track.popularity ?? null,
      discNumber: track.disc_number ?? null,
      trackNumber: track.track_number ?? null,
      albumId: album?.id ?? null,
      rawJson: JSON.stringify(track),
    },
    create: {
      spotifyTrackId: track.id,
      spotifyUri: track.uri,
      title: track.name,
      durationMs: track.duration_ms,
      previewUrl: track.preview_url,
      explicit: track.explicit,
      popularity: track.popularity ?? null,
      discNumber: track.disc_number ?? null,
      trackNumber: track.track_number ?? null,
      albumId: album?.id ?? null,
      rawJson: JSON.stringify(track),
    },
  });

  await tx.trackArtist.deleteMany({
    where: {
      trackId: savedTrack.id,
    },
  });

  for (const [index, artist] of track.artists.entries()) {
    const savedArtist = artist.id
      ? await tx.artist.upsert({
          where: {
            spotifyArtistId: artist.id,
          },
          update: {
            name: artist.name,
          },
          create: {
            spotifyArtistId: artist.id,
            name: artist.name,
          },
        })
      : await tx.artist.create({
          data: {
            name: artist.name,
          },
        });

    await tx.trackArtist.create({
      data: {
        trackId: savedTrack.id,
        artistId: savedArtist.id,
        position: index,
      },
    });
  }

  return savedTrack;
}

export async function importSavedTracks(userId: string) {
  const items = await fetchAllSpotifyPages<SpotifySavedTrackItem>(userId, "/me/tracks?limit=50");
  const importedTrackIds = new Set<string>();

  for (const item of items) {
    if (!item.track?.id) {
      continue;
    }

    await db.$transaction(async (tx) => {
      const track = await upsertTrackGraph(tx, item.track);
      importedTrackIds.add(track.id);

      await tx.userSavedTrack.upsert({
        where: {
          userId_trackId: {
            userId,
            trackId: track.id,
          },
        },
        update: {
          addedAt: new Date(item.added_at),
          importedAt: new Date(),
        },
        create: {
          userId,
          trackId: track.id,
          addedAt: new Date(item.added_at),
        },
      });
    });
  }

  await db.userSavedTrack.deleteMany({
    where: {
      userId,
      ...(importedTrackIds.size > 0
        ? {
            trackId: {
              notIn: [...importedTrackIds],
            },
          }
        : {}),
    },
  });

  return {
    imported: items.length,
  };
}

export async function listSpotifyPlaylists(userId: string) {
  const [items, user, existingImports] = await Promise.all([
    fetchAllSpotifyPages<SpotifyPlaylist>(userId, "/me/playlists?limit=50"),
    db.user.findUnique({
      where: {
        id: userId,
      },
      select: {
        spotifyUserId: true,
      },
    }),
    db.playlistImport.findMany({
      where: {
        userId,
      },
      select: {
        spotifyPlaylistId: true,
        importedAt: true,
        snapshotId: true,
      },
    }),
  ]);

  const importMap = new Map(existingImports.map((playlist) => [playlist.spotifyPlaylistId, playlist]));

  return items.map((playlist) => {
    const isOwnedByCurrentUser = playlist.owner?.id === user?.spotifyUserId;
    const canImportItems = isOwnedByCurrentUser || Boolean(playlist.collaborative);

    return {
      id: playlist.id,
      name: playlist.name,
      ownerSpotifyUserId: playlist.owner?.id ?? null,
      ownerDisplayName: playlist.owner?.display_name ?? null,
      imageUrl: playlist.images?.[0]?.url ?? null,
      trackCount: playlist.items?.total ?? playlist.tracks?.total ?? 0,
      snapshotId: playlist.snapshot_id ?? null,
      importedAt: importMap.get(playlist.id)?.importedAt ?? null,
      alreadyImported: importMap.has(playlist.id),
      collaborative: Boolean(playlist.collaborative),
      public: playlist.public ?? null,
      isOwnedByCurrentUser,
      canImportItems,
      importWarning: canImportItems
        ? null
        : "Spotify only allows playlist-item import for playlists you own or collaborate on. This followed playlist will be saved as metadata only.",
    };
  });
}

export async function importSpotifyPlaylist(userId: string, spotifyPlaylistId: string) {
  const [user, playlistList] = await Promise.all([
    db.user.findUnique({
      where: {
        id: userId,
      },
      select: {
        spotifyUserId: true,
      },
    }),
    fetchAllSpotifyPages<SpotifyPlaylist>(userId, "/me/playlists?limit=50"),
  ]);

  const playlist = playlistList.find((item) => item.id === spotifyPlaylistId);

  if (!playlist) {
    throw new Error("Playlist not found in your Spotify library.");
  }

  const isOwnedByCurrentUser = playlist.owner?.id === user?.spotifyUserId;
  const canImportItems = isOwnedByCurrentUser || Boolean(playlist.collaborative);

  const playlistImport = await db.playlistImport.upsert({
    where: {
      userId_spotifyPlaylistId: {
        userId,
        spotifyPlaylistId,
      },
    },
    update: {
      name: playlist.name,
      ownerSpotifyUserId: playlist.owner?.id ?? null,
      snapshotId: playlist.snapshot_id ?? null,
      imageUrl: playlist.images?.[0]?.url ?? null,
      importedAt: new Date(),
    },
    create: {
      userId,
      spotifyPlaylistId,
      name: playlist.name,
      ownerSpotifyUserId: playlist.owner?.id ?? null,
      snapshotId: playlist.snapshot_id ?? null,
      imageUrl: playlist.images?.[0]?.url ?? null,
    },
  });

  if (!canImportItems) {
    await db.playlistImportTrack.deleteMany({
      where: {
        playlistImportId: playlistImport.id,
      },
    });

    return {
      imported: 0,
      playlistName: playlist.name,
      importMode: "metadata_only" as const,
      warning:
        "Spotify only exposes playlist items for playlists you own or collaborate on. This followed playlist was saved locally as metadata only.",
    };
  }

  let items: SpotifyPlaylistTrackItem[];

  try {
    items = await fetchAllSpotifyPages<SpotifyPlaylistTrackItem>(
      userId,
      `/playlists/${spotifyPlaylistId}/items?limit=100`,
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Spotify playlist import failed.";

    if (!message.includes("Spotify API error 403")) {
      throw error;
    }

    throw new Error(
      "Spotify denied access to this playlist's items. Reconnect Spotify and try again. If the playlist still fails, Spotify may be restricting this playlist item feed for your current app mode.",
    );
  }

  let importedCount = 0;

  await db.$transaction(async (tx) => {
    await tx.playlistImportTrack.deleteMany({
      where: {
        playlistImportId: playlistImport.id,
      },
    });

    let position = 0;

    for (const item of items) {
      const playlistTrack = getPlaylistItemTrack(item);

      if (!playlistTrack) {
        continue;
      }

      const track = await upsertTrackGraph(tx, playlistTrack);

      await tx.playlistImportTrack.create({
        data: {
          playlistImportId: playlistImport.id,
          trackId: track.id,
          position,
        },
      });

      position += 1;
    }

    importedCount = position;
  });

  return {
    imported: importedCount,
    playlistName: playlist.name,
  };
}

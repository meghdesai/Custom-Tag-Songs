import { db } from "@/lib/db";
import { normalizedIncludes, normalizeText } from "@/lib/normalization";

export type LibraryFilters = {
  q?: string;
  artist?: string;
  year?: string;
  tag?: string;
  tagged?: string;
};

export async function getDashboardData(userId: string) {
  const [user, songCount, tagCount, taggedCount, playlistCount] = await Promise.all([
    db.user.findUnique({
      where: {
        id: userId,
      },
      include: {
        spotifyAccount: true,
      },
    }),
    db.track.count({
      where: {
        OR: [
          {
            savedByUsers: {
              some: {
                userId,
              },
            },
          },
          {
            playlistImports: {
              some: {
                playlistImport: {
                  userId,
                },
              },
            },
          },
        ],
      },
    }),
    db.tag.count({
      where: {
        userId,
      },
    }),
    db.track.count({
      where: {
        tags: {
          some: {
            tag: {
              userId,
            },
          },
        },
        OR: [
          {
            savedByUsers: {
              some: {
                userId,
              },
            },
          },
          {
            playlistImports: {
              some: {
                playlistImport: {
                  userId,
                },
              },
            },
          },
        ],
      },
    }),
    db.playlistImport.count({
      where: {
        userId,
      },
    }),
  ]);

  return {
    user,
    stats: {
      songCount,
      tagCount,
      taggedCount,
      playlistCount,
    },
  };
}

function serializeTrackSource(savedTrackCount: number, playlistNames: string[]) {
  const sources: string[] = [];

  if (savedTrackCount > 0) {
    sources.push("Saved Tracks");
  }

  sources.push(...playlistNames);

  return sources;
}

function parseStoredJson(value: string) {
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
}

export async function getLibraryData(userId: string, filters: LibraryFilters = {}) {
  const [tracks, tags] = await Promise.all([
    db.track.findMany({
      where: {
        OR: [
          {
            savedByUsers: {
              some: {
                userId,
              },
            },
          },
          {
            playlistImports: {
              some: {
                playlistImport: {
                  userId,
                },
              },
            },
          },
        ],
      },
      include: {
        album: true,
        artists: {
          orderBy: {
            position: "asc",
          },
          include: {
            artist: true,
          },
        },
        tags: {
          where: {
            tag: {
              userId,
            },
          },
          include: {
            tag: true,
          },
        },
        noteEntries: {
          where: {
            userId,
          },
        },
        savedByUsers: {
          where: {
            userId,
          },
        },
        playlistImports: {
          where: {
            playlistImport: {
              userId,
            },
          },
          include: {
            playlistImport: true,
          },
        },
      },
      orderBy: {
        updatedAt: "desc",
      },
    }),
    db.tag.findMany({
      where: {
        userId,
      },
      orderBy: {
        name: "asc",
      },
    }),
  ]);

  const filteredTracks = tracks
    .map((track) => {
      const artists = track.artists.map((entry) => entry.artist.name);
      const note = track.noteEntries[0]?.note ?? null;
      const playlistNames = track.playlistImports.map((entry) => entry.playlistImport.name);
      const tagPayload = track.tags.map((entry) => ({
        id: entry.tag.id,
        name: entry.tag.name,
        color: entry.tag.color,
      }));

      return {
        id: track.id,
        spotifyTrackId: track.spotifyTrackId,
        spotifyUri: track.spotifyUri,
        title: track.title,
        artists,
        album: track.album?.title ?? null,
        year: track.album?.releaseYear ?? null,
        language: track.language,
        explicit: track.explicit,
        durationMs: track.durationMs,
        popularity: track.popularity,
        tags: tagPayload,
        note,
        sources: serializeTrackSource(track.savedByUsers.length, playlistNames),
        rawJson: parseStoredJson(track.rawJson),
      };
    })
    .filter((track) => {
      const searchQuery = filters.q;
      const artistFilter = filters.artist;
      const yearFilter = filters.year;
      const tagFilter = filters.tag;
      const taggedFilter = filters.tagged;

      if (searchQuery) {
        const matchesQuery =
          normalizedIncludes(track.title, searchQuery) ||
          normalizedIncludes(track.album, searchQuery) ||
          track.artists.some((artist) => normalizedIncludes(artist, searchQuery)) ||
          track.tags.some((tag) => normalizedIncludes(tag.name, searchQuery)) ||
          normalizedIncludes(track.note, searchQuery);

        if (!matchesQuery) {
          return false;
        }
      }

      if (artistFilter) {
        const matchesArtist = track.artists.some((artist) => normalizedIncludes(artist, artistFilter));
        if (!matchesArtist) {
          return false;
        }
      }

      if (yearFilter) {
        if (String(track.year ?? "") !== String(yearFilter)) {
          return false;
        }
      }

      if (tagFilter) {
        const normalizedFilterTag = normalizeText(tagFilter);
        const hasTag = track.tags.some(
          (tag) => tag.id === tagFilter || normalizeText(tag.name) === normalizedFilterTag,
        );

        if (!hasTag) {
          return false;
        }
      }

      if (taggedFilter === "tagged" && track.tags.length === 0) {
        return false;
      }

      if (taggedFilter === "untagged" && track.tags.length > 0) {
        return false;
      }

      return true;
    })
    .sort((left, right) => {
      const leftKey = `${left.artists.join(", ")} ${left.title}`.toLowerCase();
      const rightKey = `${right.artists.join(", ")} ${right.title}`.toLowerCase();
      return leftKey.localeCompare(rightKey);
    });

  return {
    tracks: filteredTracks,
    tags: tags.map((tag) => ({
      id: tag.id,
      name: tag.name,
      color: tag.color,
    })),
  };
}

export async function getTagList(userId: string) {
  return db.tag.findMany({
    where: {
      userId,
    },
    orderBy: {
      name: "asc",
    },
  });
}

export async function getRankingCandidates(userId: string) {
  return db.track.findMany({
    where: {
      OR: [
        {
          savedByUsers: {
            some: {
              userId,
            },
          },
        },
        {
          playlistImports: {
            some: {
              playlistImport: {
                userId,
              },
            },
          },
        },
      ],
    },
    include: {
      album: true,
      artists: {
        orderBy: {
          position: "asc",
        },
        include: {
          artist: true,
        },
      },
      tags: {
        where: {
          tag: {
            userId,
          },
        },
        include: {
          tag: true,
        },
      },
      noteEntries: {
        where: {
          userId,
        },
      },
    },
  });
}

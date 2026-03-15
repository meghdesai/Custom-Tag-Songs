import { db } from "@/lib/db";
import { normalizeText } from "@/lib/normalization";

export async function upsertUserTag(userId: string, name: string, color?: string | null) {
  const trimmedName = name.trim();
  const normalizedName = normalizeText(trimmedName);

  if (!trimmedName || !normalizedName) {
    throw new Error("Tag name cannot be empty.");
  }

  return db.tag.upsert({
    where: {
      userId_normalizedName: {
        userId,
        normalizedName,
      },
    },
    update: {
      name: trimmedName,
      ...(typeof color !== "undefined" ? { color } : {}),
    },
    create: {
      userId,
      name: trimmedName,
      normalizedName,
      color: color ?? null,
    },
  });
}

export async function syncTrackTags(userId: string, trackId: string, tagIds: string[]) {
  const currentTags = await db.trackTag.findMany({
    where: {
      trackId,
      tag: {
        userId,
      },
    },
    select: {
      tagId: true,
    },
  });

  const currentTagIds = currentTags.map((tag) => tag.tagId);
  const nextTagIds = [...new Set(tagIds)];
  const toAdd = nextTagIds.filter((tagId) => !currentTagIds.includes(tagId));
  const toRemove = currentTagIds.filter((tagId) => !nextTagIds.includes(tagId));

  if (toRemove.length > 0) {
    await db.trackTag.deleteMany({
      where: {
        trackId,
        tagId: {
          in: toRemove,
        },
      },
    });
  }

  if (toAdd.length > 0) {
    await db.$transaction(
      toAdd.map((tagId) =>
        db.trackTag.upsert({
          where: {
            trackId_tagId: {
              trackId,
              tagId,
            },
          },
          update: {},
          create: {
            trackId,
            tagId,
          },
        }),
      ),
    );
  }
}

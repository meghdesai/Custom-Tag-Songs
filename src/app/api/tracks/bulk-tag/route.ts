import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import { bulkTagSchema } from "@/lib/schemas";
import { upsertUserTag } from "@/lib/tags";
import { jsonError } from "@/lib/utils";

async function verifyTrackAccess(userId: string, trackIds: string[]) {
  const accessibleTracks = await db.track.findMany({
    where: {
      id: {
        in: trackIds,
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
    select: {
      id: true,
    },
  });

  return accessibleTracks.length === trackIds.length;
}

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

  const parsed = bulkTagSchema.safeParse(payload);

  if (!parsed.success) {
    return jsonError("Invalid bulk tag payload.", 400, parsed.error.flatten());
  }

  const hasAccess = await verifyTrackAccess(user.id, parsed.data.trackIds);
  if (!hasAccess) {
    return jsonError("One or more tracks are unavailable.", 404);
  }

  try {
    const tags: Array<Awaited<ReturnType<typeof upsertUserTag>>> = [];

    for (const tagName of parsed.data.tagNames) {
      tags.push(await upsertUserTag(user.id, tagName));
    }

    if (parsed.data.action === "add") {
      await db.$transaction(
        parsed.data.trackIds.flatMap((trackId) =>
          tags.map((tag) =>
            db.trackTag.upsert({
              where: {
                trackId_tagId: {
                  trackId,
                  tagId: tag.id,
                },
              },
              update: {},
              create: {
                trackId,
                tagId: tag.id,
              },
            }),
          ),
        ),
      );
    } else {
      await db.trackTag.deleteMany({
        where: {
          trackId: {
            in: parsed.data.trackIds,
          },
          tagId: {
            in: tags.map((tag) => tag.id),
          },
        },
      });
    }

    return Response.json({
      ok: true,
      tags,
    });
  } catch (error) {
    return jsonError(
      error instanceof Error ? error.message : "Failed to update tags.",
      500,
    );
  }
}

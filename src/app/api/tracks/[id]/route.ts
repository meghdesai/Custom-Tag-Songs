import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import { trackPatchSchema } from "@/lib/schemas";
import { syncTrackTags } from "@/lib/tags";
import { jsonError } from "@/lib/utils";

async function ensureTrackAccess(userId: string, trackId: string) {
  return db.track.findFirst({
    where: {
      id: trackId,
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
  });
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();

  if (!user) {
    return jsonError("Not authenticated.", 401);
  }

  const { id } = await params;
  const track = await ensureTrackAccess(user.id, id);

  if (!track) {
    return jsonError("Track not found.", 404);
  }

  let payload: unknown;

  try {
    payload = await request.json();
  } catch {
    return jsonError("Invalid JSON body.");
  }

  const parsed = trackPatchSchema.safeParse(payload);
  if (!parsed.success) {
    return jsonError("Invalid track update payload.", 400, parsed.error.flatten());
  }

  try {
    if (typeof parsed.data.language !== "undefined") {
      await db.track.update({
        where: {
          id,
        },
        data: {
          language: parsed.data.language?.trim() || null,
        },
      });
    }

    if (typeof parsed.data.note !== "undefined") {
      const note = parsed.data.note?.trim();

      if (note) {
        await db.trackNote.upsert({
          where: {
            userId_trackId: {
              userId: user.id,
              trackId: id,
            },
          },
          update: {
            note,
          },
          create: {
            userId: user.id,
            trackId: id,
            note,
          },
        });
      } else {
        await db.trackNote.deleteMany({
          where: {
            userId: user.id,
            trackId: id,
          },
        });
      }
    }

    if (parsed.data.tagIds) {
      const validTags = await db.tag.findMany({
        where: {
          userId: user.id,
          id: {
            in: parsed.data.tagIds,
          },
        },
        select: {
          id: true,
        },
      });

      await syncTrackTags(
        user.id,
        id,
        validTags.map((tag) => tag.id),
      );
    }

    return Response.json({ ok: true });
  } catch (error) {
    return jsonError(
      error instanceof Error ? error.message : "Failed to update track.",
      500,
    );
  }
}

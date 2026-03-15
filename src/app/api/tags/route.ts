import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import { tagCreateSchema } from "@/lib/schemas";
import { upsertUserTag } from "@/lib/tags";
import { jsonError } from "@/lib/utils";

export async function GET() {
  const user = await getCurrentUser();

  if (!user) {
    return jsonError("Not authenticated.", 401);
  }

  const tags = await db.tag.findMany({
    where: {
      userId: user.id,
    },
    orderBy: {
      name: "asc",
    },
    include: {
      _count: {
        select: {
          tracks: true,
        },
      },
    },
  });

  return Response.json({
    tags: tags.map((tag) => ({
      id: tag.id,
      name: tag.name,
      color: tag.color,
      trackCount: tag._count.tracks,
    })),
  });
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

  const parsed = tagCreateSchema.safeParse(payload);
  if (!parsed.success) {
    return jsonError("Invalid tag payload.", 400, parsed.error.flatten());
  }

  try {
    const tag = await upsertUserTag(user.id, parsed.data.name, parsed.data.color);
    return Response.json(tag, { status: 201 });
  } catch (error) {
    return jsonError(
      error instanceof Error ? error.message : "Failed to create tag.",
      500,
    );
  }
}

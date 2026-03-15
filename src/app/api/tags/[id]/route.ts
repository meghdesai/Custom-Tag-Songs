import { db } from "@/lib/db";
import { normalizeText } from "@/lib/normalization";
import { getCurrentUser } from "@/lib/session";
import { tagUpdateSchema } from "@/lib/schemas";
import { jsonError } from "@/lib/utils";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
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

  const parsed = tagUpdateSchema.safeParse(payload);
  if (!parsed.success) {
    return jsonError("Invalid tag update payload.", 400, parsed.error.flatten());
  }

  const { id } = await params;
  const existingTag = await db.tag.findFirst({
    where: {
      id,
      userId: user.id,
    },
  });

  if (!existingTag) {
    return jsonError("Tag not found.", 404);
  }

  try {
    const updated = await db.tag.update({
      where: {
        id,
      },
      data: {
        ...(parsed.data.name
          ? {
              name: parsed.data.name.trim(),
              normalizedName: normalizeText(parsed.data.name),
            }
          : {}),
        ...(typeof parsed.data.color !== "undefined" ? { color: parsed.data.color } : {}),
      },
    });

    return Response.json(updated);
  } catch (error) {
    return jsonError(
      error instanceof Error ? error.message : "Failed to update tag.",
      500,
    );
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();

  if (!user) {
    return jsonError("Not authenticated.", 401);
  }

  const { id } = await params;

  try {
    await db.tag.delete({
      where: {
        id,
      },
    });

    return Response.json({ ok: true });
  } catch (error) {
    return jsonError(
      error instanceof Error ? error.message : "Failed to delete tag.",
      500,
    );
  }
}

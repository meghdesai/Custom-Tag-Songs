import { getUserMemory, upsertUserMemory } from "@/lib/memory";
import { getCurrentUser } from "@/lib/session";
import { userMemorySchema } from "@/lib/schemas";
import { jsonError } from "@/lib/utils";

export async function GET() {
  const user = await getCurrentUser();

  if (!user) {
    return jsonError("Not authenticated.", 401);
  }

  const content = await getUserMemory(user.id);
  return Response.json({ content });
}

export async function PUT(request: Request) {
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

  const parsed = userMemorySchema.safeParse(payload);

  if (!parsed.success) {
    return jsonError("Invalid memory payload.", 400, parsed.error.flatten());
  }

  try {
    const memory = await upsertUserMemory(user.id, parsed.data.content);
    return Response.json(memory);
  } catch (error) {
    return jsonError(
      error instanceof Error ? error.message : "Failed to update memory.",
      500,
    );
  }
}

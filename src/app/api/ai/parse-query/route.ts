import { parsePromptWithAi } from "@/lib/ai";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import { parsePromptInputSchema } from "@/lib/schemas";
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

  const parsed = parsePromptInputSchema.safeParse(payload);
  if (!parsed.success) {
    return jsonError("Invalid prompt payload.", 400, parsed.error.flatten());
  }

  try {
    const result = await parsePromptWithAi(parsed.data.prompt, user.id);

    await db.savedQuery.create({
      data: {
        userId: user.id,
        prompt: parsed.data.prompt,
        parsedJson: JSON.stringify(result.parsedQuery),
      },
    });

    return Response.json(result);
  } catch (error) {
    return jsonError(
      error instanceof Error
        ? error.message
        : "The prompt could not be parsed. Try rephrasing it.",
      500,
    );
  }
}

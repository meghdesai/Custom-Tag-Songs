import { db } from "@/lib/db";

export async function getUserMemory(userId: string) {
  const memory = await db.userMemory.findUnique({
    where: {
      userId,
    },
  });

  return memory?.content ?? "";
}

export async function upsertUserMemory(userId: string, content: string) {
  const normalizedContent = content.trim();

  if (!normalizedContent) {
    await db.userMemory.deleteMany({
      where: {
        userId,
      },
    });

    return {
      content: "",
    };
  }

  const memory = await db.userMemory.upsert({
    where: {
      userId,
    },
    update: {
      content: normalizedContent,
    },
    create: {
      userId,
      content: normalizedContent,
    },
  });

  return {
    content: memory.content,
  };
}

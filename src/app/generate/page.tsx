import { GenerateClient } from "@/components/generate-client";
import { requirePageUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { normalizeText } from "@/lib/normalization";

export default async function GeneratePage() {
  const user = await requirePageUser();
  const [userMemory, recentQueries] = await Promise.all([
    db.userMemory.findUnique({
      where: {
        userId: user.id,
      },
    }),
    db.savedQuery.findMany({
      where: {
        userId: user.id,
      },
      orderBy: {
        createdAt: "desc",
      },
      take: 24,
    }),
  ]);

  const uniqueRecentQueries = [];
  const seenPrompts = new Set<string>();

  for (const query of recentQueries) {
    const normalizedPrompt = normalizeText(query.prompt);

    if (!normalizedPrompt || seenPrompts.has(normalizedPrompt)) {
      continue;
    }

    uniqueRecentQueries.push(query);
    seenPrompts.add(normalizedPrompt);

    if (uniqueRecentQueries.length === 3) {
      break;
    }
  }

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:py-10">
      <GenerateClient
        initialMemory={userMemory?.content ?? ""}
        recentPrompts={uniqueRecentQueries.map((query) => ({
          id: query.id,
          prompt: query.prompt,
          createdAt: query.createdAt.toISOString(),
        }))}
      />
    </main>
  );
}

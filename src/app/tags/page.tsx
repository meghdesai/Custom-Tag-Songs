import { TagManager } from "@/components/tag-manager";
import { requirePageUser } from "@/lib/auth";
import { db } from "@/lib/db";

export default async function TagsPage() {
  const user = await requirePageUser();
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

  return (
    <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:py-10">
      <TagManager
        initialTags={tags.map((tag) => ({
          id: tag.id,
          name: tag.name,
          color: tag.color,
          trackCount: tag._count.tracks,
        }))}
      />
    </main>
  );
}

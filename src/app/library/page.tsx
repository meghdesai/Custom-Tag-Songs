import { LibraryClient } from "@/components/library-client";
import { requirePageUser } from "@/lib/auth";
import { getLibraryData } from "@/lib/queries";

export default async function LibraryPage() {
  const user = await requirePageUser();
  const initialData = await getLibraryData(user.id);

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:py-10">
      <LibraryClient initialData={initialData} />
    </main>
  );
}

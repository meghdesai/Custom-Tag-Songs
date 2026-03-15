import { getLibraryData } from "@/lib/queries";
import { getCurrentUser } from "@/lib/session";
import { jsonError } from "@/lib/utils";

export async function GET(request: Request) {
  const user = await getCurrentUser();

  if (!user) {
    return jsonError("Not authenticated.", 401);
  }

  const url = new URL(request.url);

  const data = await getLibraryData(user.id, {
    q: url.searchParams.get("q") ?? undefined,
    artist: url.searchParams.get("artist") ?? undefined,
    year: url.searchParams.get("year") ?? undefined,
    tag: url.searchParams.get("tag") ?? undefined,
    tagged: url.searchParams.get("tagged") ?? undefined,
  });

  return Response.json(data);
}

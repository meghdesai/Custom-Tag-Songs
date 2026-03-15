import { getCurrentUser } from "@/lib/session";
import { getDashboardData } from "@/lib/queries";

export async function GET() {
  const user = await getCurrentUser();

  if (!user) {
    return Response.json({ user: null }, { status: 200 });
  }

  const data = await getDashboardData(user.id);
  return Response.json(data);
}

import { redirect } from "next/navigation";

import { getCurrentUser } from "@/lib/session";

export async function requirePageUser() {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/");
  }

  return user;
}

"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";

type SessionControlsProps = {
  user:
    | {
        displayName: string;
      }
    | null;
  loginHref: string;
};

export function SessionControls({ user, loginHref }: SessionControlsProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  if (!user) {
    return (
      <a href={loginHref}>
        <Button size="sm" className="text-white">
          Connect Spotify
        </Button>
      </a>
    );
  }

  return (
    <div className="flex items-center gap-3">
      <span className="hidden rounded-full bg-white/60 px-3 py-2 text-sm text-[var(--color-muted)] sm:inline-flex">
        {user.displayName}
      </span>
      <Button
        variant="secondary"
        size="sm"
        disabled={isPending}
        onClick={() => {
          startTransition(async () => {
            const response = await fetch("/api/spotify/logout", {
              method: "POST",
            });

            if (!response.ok) {
              toast.error("Could not log out.");
              return;
            }

            toast.success("Spotify session cleared.");
            router.push("/");
            router.refresh();
          });
        }}
      >
        {isPending ? "Logging out..." : "Logout"}
      </Button>
    </div>
  );
}

import Link from "next/link";
import { Music4, Sparkles } from "lucide-react";

import { SessionControls } from "@/components/session-controls";
import { getOptionalAppUrl } from "@/lib/env";
import { getCurrentUser } from "@/lib/session";

const navItems = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/library", label: "Library" },
  { href: "/tags", label: "Tags" },
  { href: "/generate", label: "Generate" },
  { href: "/settings", label: "Settings" },
];

export async function SiteHeader() {
  const user = await getCurrentUser();
  const appUrl = getOptionalAppUrl();
  const loginHref = appUrl ? `${appUrl}/api/spotify/login` : "/api/spotify/login";

  return (
    <header className="sticky top-0 z-20 border-b border-black/6 bg-[color:rgba(249,244,234,0.86)] backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-6 px-4 py-4 sm:px-6">
        <div className="flex items-center gap-4">
          <Link href="/" className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--color-ink)] text-[var(--color-paper)]">
              <Music4 className="h-5 w-5" />
            </span>
            <div>
              <div className="font-semibold tracking-tight text-[var(--color-ink)]">TagTunes</div>
              <div className="text-xs text-[var(--color-muted)]">
                Your Spotify library, tagged your way
              </div>
            </div>
          </Link>
          {user ? (
            <nav className="hidden items-center gap-1 rounded-full bg-white/50 p-1 md:flex">
              {navItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="rounded-full px-4 py-2 text-sm text-[var(--color-muted)] transition hover:bg-white hover:text-[var(--color-ink)]"
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          ) : null}
        </div>
        <div className="flex items-center gap-3">
          <div className="hidden items-center gap-2 rounded-full bg-[var(--color-accent-soft)] px-3 py-2 text-xs font-medium text-[var(--color-ink)] lg:flex">
            <Sparkles className="h-3.5 w-3.5" />
            Local-first playlist generation
          </div>
          <SessionControls
            user={user ? { displayName: user.displayName } : null}
            loginHref={loginHref}
          />
        </div>
      </div>
    </header>
  );
}

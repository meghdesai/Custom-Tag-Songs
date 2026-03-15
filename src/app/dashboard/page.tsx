import Link from "next/link";
import { ArrowUpRight, BarChart3, Library, Tags } from "lucide-react";

import { DashboardSyncPanel } from "@/components/dashboard-sync-panel";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { requirePageUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { getDashboardData } from "@/lib/queries";

export default async function DashboardPage() {
  const user = await requirePageUser();
  const [{ stats, user: hydratedUser }, recentPlaylists] = await Promise.all([
    getDashboardData(user.id),
    db.generatedPlaylist.findMany({
      where: {
        userId: user.id,
      },
      orderBy: {
        createdAt: "desc",
      },
      take: 5,
    }),
  ]);

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:py-10">
      <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <Card className="space-y-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm uppercase tracking-[0.24em] text-[var(--color-muted)]">Dashboard</p>
              <h1 className="mt-1 text-4xl font-semibold tracking-tight text-[var(--color-ink)]">
                {hydratedUser?.displayName ?? "Spotify user"}
              </h1>
              <p className="mt-2 text-sm text-[var(--color-muted)]">
                Connected to Spotify as {hydratedUser?.spotifyAccount ? "active" : "not connected"}.
              </p>
            </div>
            {hydratedUser?.country ? <Badge>{hydratedUser.country}</Badge> : null}
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard label="Imported songs" value={stats.songCount} icon={<Library className="h-4 w-4" />} />
            <StatCard label="Tagged songs" value={stats.taggedCount} icon={<Tags className="h-4 w-4" />} />
            <StatCard label="Tags" value={stats.tagCount} icon={<BarChart3 className="h-4 w-4" />} />
          </div>
          <div className="flex flex-wrap gap-3">
            <QuickLink href="/library" label="Open Library" />
            <QuickLink href="/generate" label="Generate Playlist" />
            <QuickLink href="/tags" label="Manage Tags" />
          </div>
        </Card>

        <Card className="space-y-4">
          <div>
            <p className="text-sm uppercase tracking-[0.24em] text-[var(--color-muted)]">Recent exports</p>
            <h2 className="mt-1 text-2xl font-semibold tracking-tight text-[var(--color-ink)]">
              Generated playlists
            </h2>
          </div>
          <div className="space-y-3">
            {recentPlaylists.length === 0 ? (
              <p className="rounded-[24px] bg-white/60 px-4 py-5 text-sm text-[var(--color-muted)]">
                No playlists exported yet. Run a prompt on the Generate page and send the ranked
                tracks back to Spotify.
              </p>
            ) : (
              recentPlaylists.map((playlist) => (
                <div key={playlist.id} className="rounded-[24px] bg-white/65 px-4 py-4">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="font-medium text-[var(--color-ink)]">{playlist.name}</p>
                      <p className="mt-1 text-sm text-[var(--color-muted)]">{playlist.prompt}</p>
                    </div>
                    {playlist.spotifyPlaylistUrl ? (
                      <a
                        href={playlist.spotifyPlaylistUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex rounded-full bg-[var(--color-ink)] px-3 py-2 text-sm font-medium text-[var(--color-paper)]"
                      >
                        Open
                      </a>
                    ) : null}
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>

      <div className="mt-6">
        <DashboardSyncPanel />
      </div>
    </main>
  );
}

function StatCard({
  label,
  value,
  icon,
}: {
  label: string;
  value: number;
  icon: React.ReactNode;
}) {
  return (
    <div className="rounded-[24px] bg-white/60 p-4">
      <div className="flex items-center justify-between gap-2 text-[var(--color-muted)]">
        <span className="text-sm">{label}</span>
        {icon}
      </div>
      <div className="mt-3 text-4xl font-semibold tracking-tight text-[var(--color-ink)]">{value}</div>
    </div>
  );
}

function QuickLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-2 rounded-full border border-black/10 bg-white/70 px-4 py-2 text-sm font-medium text-[var(--color-ink)]"
    >
      {label}
      <ArrowUpRight className="h-4 w-4" />
    </Link>
  );
}

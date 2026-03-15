import Link from "next/link";
import { headers } from "next/headers";
import { ArrowRight, Database, Music4, Tags, WandSparkles } from "lucide-react";

import { Card } from "@/components/ui/card";
import { getOptionalAppUrl } from "@/lib/env";
import { getCurrentUser } from "@/lib/session";

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const user = await getCurrentUser();
  const { error } = await searchParams;
  const appUrl = getOptionalAppUrl();
  const loginHref = appUrl ? `${appUrl}/api/spotify/login` : "/api/spotify/login";
  const headerStore = await headers();
  const currentHost = headerStore.get("host");
  const configuredHost = appUrl ? new URL(appUrl).host : null;
  const showHostWarning = Boolean(currentHost && configuredHost && currentHost !== configuredHost);

  return (
    <main className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:py-20">
      <section className="grid gap-8 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
        <div className="space-y-6">
          <div className="inline-flex rounded-full bg-[var(--color-accent-soft)] px-4 py-2 text-sm font-medium text-[var(--color-ink)]">
            Spotify in, local tagging out
          </div>
          <div className="space-y-4">
            <h1 className="max-w-3xl text-5xl font-semibold tracking-tight text-[var(--color-ink)] sm:text-6xl">
              Build playlists from your own tags, not Spotify’s black box.
            </h1>
            <p className="max-w-2xl text-lg leading-8 text-[var(--color-muted)]">
              TagTunes imports your saved songs and playlists, stores your custom tags and notes
              locally, turns natural-language prompts into structured filters, and exports the final
              ranked result back to Spotify.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            {user ? (
              <Link
                href="/dashboard"
                className="inline-flex min-w-[12rem] items-center justify-center gap-2 rounded-full bg-[var(--color-ink)] px-6 py-3 text-sm font-semibold shadow-[0_14px_40px_rgba(12,33,32,0.2)] transition hover:bg-[var(--color-ink-strong)]"
                style={{ color: "#ffffff" }}
              >
                <span style={{ color: "#ffffff" }}>Open Dashboard</span>
                <ArrowRight className="h-4 w-4 shrink-0" style={{ color: "#ffffff" }} />
              </Link>
            ) : (
              <a
                href={loginHref}
                className="inline-flex min-w-[12rem] items-center justify-center gap-2 rounded-full bg-[var(--color-ink)] px-6 py-3 text-sm font-semibold shadow-[0_14px_40px_rgba(12,33,32,0.2)] transition hover:bg-[var(--color-ink-strong)]"
                style={{ color: "#ffffff" }}
              >
                <span style={{ color: "#ffffff" }}>Connect Spotify</span>
                <ArrowRight className="h-4 w-4 shrink-0" style={{ color: "#ffffff" }} />
              </a>
            )}
            <Link
              href="/generate"
              className="inline-flex items-center gap-2 rounded-full border border-black/10 bg-white/70 px-5 py-3 text-sm font-medium text-[var(--color-ink)]"
            >
              See the generator
            </Link>
          </div>
          {error ? (
            <div className="rounded-[28px] border border-[#c9705e] bg-[#fff3ef] px-5 py-4 text-sm text-[#8f2d1d]">
              Spotify auth returned an error: <span className="font-medium">{error}</span>
            </div>
          ) : null}
          {showHostWarning ? (
            <div className="rounded-[28px] border border-[#d2b679] bg-[#fff7df] px-5 py-4 text-sm text-[#5f4d17]">
              You are viewing TagTunes at <span className="font-medium">{currentHost}</span>, but
              `APP_URL` is set to <span className="font-medium">{configuredHost}</span>. Spotify auth
              works best when you open the app on the same host as `APP_URL`.
            </div>
          ) : null}
        </div>
        <Card className="overflow-hidden bg-[linear-gradient(145deg,rgba(255,255,255,0.86),rgba(226,241,233,0.72))] p-0">
          <div className="border-b border-black/8 px-6 py-5">
            <div className="text-sm uppercase tracking-[0.24em] text-[var(--color-muted)]">How it works</div>
          </div>
          <div className="grid gap-6 p-6">
            <FeatureRow
              icon={<Music4 className="h-5 w-5" />}
              title="Import metadata"
              description="Saved tracks and playlists come in through Spotify, with IDs, URIs, albums, artists, and raw payloads preserved locally."
            />
            <FeatureRow
              icon={<Tags className="h-5 w-5" />}
              title="Tag at speed"
              description="Create custom tags like late-night, winter, Hindi, or heartbreak and apply them track by track or in bulk."
            />
            <FeatureRow
              icon={<WandSparkles className="h-5 w-5" />}
              title="Parse prompts"
              description="An OpenAI-compatible endpoint turns requests like “melancholy Hindi songs by Arijit Singh from the 2010s” into structured filters."
            />
            <FeatureRow
              icon={<Database className="h-5 w-5" />}
              title="Rank locally"
              description="Filtering, scoring, notes, and match explanations happen against your own SQLite database, then export ranked tracks back to Spotify."
            />
          </div>
        </Card>
      </section>
    </main>
  );
}

function FeatureRow({
  icon,
  title,
  description,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <div className="flex items-start gap-4 rounded-[24px] bg-white/65 p-4">
      <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--color-ink)] text-[var(--color-paper)]">
        {icon}
      </div>
      <div>
        <h2 className="font-semibold text-[var(--color-ink)]">{title}</h2>
        <p className="mt-1 text-sm leading-6 text-[var(--color-muted)]">{description}</p>
      </div>
    </div>
  );
}

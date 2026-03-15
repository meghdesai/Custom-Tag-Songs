import { SettingsMemoryEditor } from "@/components/settings-memory-editor";
import { Card } from "@/components/ui/card";
import { requirePageUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { getAiConfigSummary } from "@/lib/env";

const envRows = [
  { key: "SPOTIFY_CLIENT_ID", description: "Spotify app client ID" },
  { key: "SPOTIFY_REDIRECT_URI", description: "OAuth callback URL" },
  { key: "SPOTIFY_SCOPES", description: "Space-separated scopes for the MVP" },
  { key: "APP_URL", description: "Base URL used for redirects and links" },
  { key: "DATABASE_URL", description: "SQLite path for Prisma" },
  { key: "LLM_BASE_URL", description: "Optional explicit OpenAI-compatible API base URL" },
  { key: "LLM_API_KEY", description: "Optional explicit API key for a generic provider" },
  { key: "LLM_MODEL", description: "Optional explicit generic chat completion model name" },
  { key: "OPENROUTER_API_KEY", description: "Preferred shortcut key for OpenRouter" },
  { key: "OPENROUTER_MODEL", description: "Preferred shortcut model for OpenRouter" },
  { key: "OPENROUTER_APP_NAME", description: "Optional app name sent in OpenRouter headers" },
];

export default async function SettingsPage() {
  const user = await requirePageUser();
  const [spotifyAccount, userMemory] = await Promise.all([
    db.spotifyAccount.findUnique({
      where: {
        userId: user.id,
      },
    }),
    db.userMemory.findUnique({
      where: {
        userId: user.id,
      },
    }),
  ]);
  const aiSummary = getAiConfigSummary();

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:py-10">
      <div className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
        <Card className="space-y-4">
          <div>
            <p className="text-sm uppercase tracking-[0.24em] text-[var(--color-muted)]">Connection</p>
            <h1 className="mt-1 text-3xl font-semibold tracking-tight text-[var(--color-ink)]">
              Spotify status
            </h1>
          </div>
          <div className="rounded-[24px] bg-white/65 p-4">
            <p className="text-sm text-[var(--color-muted)]">User</p>
            <p className="mt-1 font-medium text-[var(--color-ink)]">{user.displayName}</p>
          </div>
          <div className="rounded-[24px] bg-white/65 p-4">
            <p className="text-sm text-[var(--color-muted)]">Connected</p>
            <p className="mt-1 font-medium text-[var(--color-ink)]">
              {spotifyAccount ? "Yes" : "No"}
            </p>
          </div>
          <div className="rounded-[24px] bg-white/65 p-4">
            <p className="text-sm text-[var(--color-muted)]">Token expiry</p>
            <p className="mt-1 font-medium text-[var(--color-ink)]">
              {spotifyAccount ? spotifyAccount.expiresAt.toLocaleString() : "Not available"}
            </p>
          </div>
          <div className="rounded-[24px] bg-white/65 p-4">
            <p className="text-sm text-[var(--color-muted)]">AI provider</p>
            <p className="mt-1 font-medium text-[var(--color-ink)]">
              {aiSummary.configured
                ? aiSummary.provider === "openrouter"
                  ? `OpenRouter (${aiSummary.model})`
                  : `Generic provider (${aiSummary.model})`
                : "Fallback parser only"}
            </p>
          </div>
          <div className="rounded-[24px] bg-white/65 p-4">
            <p className="text-sm text-[var(--color-muted)]">Spotify redirect URI</p>
            <p className="mt-1 break-all font-mono text-sm text-[var(--color-ink)]">
              {process.env.SPOTIFY_REDIRECT_URI || "Missing"}
            </p>
          </div>
        </Card>

        <Card className="space-y-4">
          <div>
            <p className="text-sm uppercase tracking-[0.24em] text-[var(--color-muted)]">Environment</p>
            <h2 className="mt-1 text-3xl font-semibold tracking-tight text-[var(--color-ink)]">
              Required configuration
            </h2>
            <p className="mt-2 text-sm text-[var(--color-muted)]">
              The app reads these values from `.env` or your local shell. Secrets are never rendered;
              you only get a configured or missing status here.
            </p>
          </div>
          <div className="space-y-3">
            {envRows.map((row) => (
              <div key={row.key} className="rounded-[24px] bg-white/65 px-4 py-4">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="font-mono text-sm text-[var(--color-ink)]">{row.key}</p>
                    <p className="mt-1 text-sm text-[var(--color-muted)]">{row.description}</p>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-medium ${
                      process.env[row.key]
                        ? "bg-[var(--color-accent-soft)] text-[var(--color-ink)]"
                        : "bg-[#fff3ef] text-[#8f2d1d]"
                    }`}
                  >
                    {process.env[row.key] ? "Configured" : "Missing"}
                  </span>
                </div>
              </div>
            ))}
          </div>
          {aiSummary.provider === "openrouter" ? (
            <div className="rounded-[24px] border border-[var(--color-accent)]/25 bg-[var(--color-accent-soft)]/55 px-4 py-4">
              <p className="font-medium text-[var(--color-ink)]">OpenRouter note</p>
              <p className="mt-1 text-sm text-[var(--color-muted)]">
                If free-model parsing returns a `404`, check both your OpenRouter privacy settings
                and provider restrictions. An `Allowed Providers = OpenAI` rule can block free
                models that are routed through non-OpenAI providers.
              </p>
            </div>
          ) : null}
        </Card>
      </div>

      <div className="mt-6">
        <SettingsMemoryEditor initialContent={userMemory?.content ?? ""} />
      </div>
    </main>
  );
}

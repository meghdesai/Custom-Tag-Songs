"use client";

import { Sparkles, Wand2 } from "lucide-react";
import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { ParsedQuery } from "@/lib/schemas";

type PreviewTrack = {
  trackId: string;
  spotifyUri: string;
  title: string;
  artists: string[];
  album: string | null;
  year: number | null;
  score: number;
  reasons: string[];
};

type RecentPrompt = {
  id: string;
  prompt: string;
  createdAt: string;
};

function getErrorMessage(payload: unknown, fallback: string) {
  if (
    payload &&
    typeof payload === "object" &&
    "error" in payload &&
    typeof payload.error === "string"
  ) {
    return payload.error;
  }

  return fallback;
}

export function GenerateClient({
  initialMemory,
  recentPrompts,
}: {
  initialMemory: string;
  recentPrompts: RecentPrompt[];
}) {
  const [prompt, setPrompt] = useState("Melancholy Hindi songs by Arijit Singh from the 2010s");
  const [parsedQuery, setParsedQuery] = useState<ParsedQuery | null>(null);
  const [parserWarning, setParserWarning] = useState<string | null>(null);
  const [parserMeta, setParserMeta] = useState<{
    parserMode: string;
    provider: string;
    memoryApplied: boolean;
  } | null>(null);
  const [results, setResults] = useState<PreviewTrack[]>([]);
  const [playlistName, setPlaylistName] = useState("");
  const [createdPlaylistUrl, setCreatedPlaylistUrl] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isParsing, startParsingTransition] = useTransition();
  const [isPreviewing, startPreviewTransition] = useTransition();
  const [isCreating, startCreateTransition] = useTransition();

  const selectedCount = useMemo(
    () => results.filter((result) => selectedIds.includes(result.trackId)).length,
    [results, selectedIds],
  );

  const parsePrompt = () => {
    startParsingTransition(async () => {
      const response = await fetch("/api/ai/parse-query", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ prompt }),
      });
      const payload = await response.json();

      if (!response.ok) {
        toast.error(getErrorMessage(payload, "Prompt parsing failed."));
        return;
      }

      setParsedQuery(payload.parsedQuery);
      setPlaylistName(payload.parsedQuery.playlist_name);
      setParserWarning(payload.warning ?? null);
      setParserMeta({
        parserMode: payload.parserMode,
        provider: payload.provider,
        memoryApplied: Boolean(payload.memoryApplied),
      });
      toast.success(
        payload.parserMode === "llm"
          ? payload.provider === "openrouter"
            ? "Prompt parsed with OpenRouter."
            : "Prompt parsed with the LLM."
          : "Fallback parser used.",
      );
    });
  };

  const previewPlaylist = () => {
    startPreviewTransition(async () => {
      const response = await fetch("/api/generate/preview", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          prompt,
          ...(parsedQuery ? { parsedQuery } : {}),
        }),
      });
      const payload = await response.json();

      if (!response.ok) {
        toast.error(getErrorMessage(payload, "Could not generate a preview."));
        return;
      }

      setParsedQuery(payload.parsedQuery);
      setPlaylistName(payload.parsedQuery.playlist_name);
      setParserWarning(payload.warning ?? null);
      setParserMeta({
        parserMode: payload.parserMode,
        provider: payload.provider,
        memoryApplied: Boolean(payload.memoryApplied),
      });
      setResults(payload.results ?? []);
      setSelectedIds((payload.results ?? []).map((track: PreviewTrack) => track.trackId));
      setCreatedPlaylistUrl(null);
      toast.success(`Preview ready with ${(payload.results ?? []).length} tracks.`);
    });
  };

  const createPlaylist = () => {
    if (!parsedQuery) {
      toast.error("Parse the prompt first.");
      return;
    }

    if (selectedIds.length === 0) {
      toast.error("Select at least one track.");
      return;
    }

    startCreateTransition(async () => {
      const response = await fetch("/api/generate/create-playlist", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: playlistName || parsedQuery.playlist_name,
          prompt,
          parsedQuery,
          trackIds: selectedIds,
        }),
      });
      const payload = await response.json();

      if (!response.ok) {
        toast.error(getErrorMessage(payload, "Could not create the playlist."));
        return;
      }

      setCreatedPlaylistUrl(payload.playlistUrl);
      toast.success("Playlist created on Spotify.");
    });
  };

  return (
    <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
      <Card className="space-y-5">
        <div>
          <p className="text-sm uppercase tracking-[0.24em] text-[var(--color-muted)]">Prompt</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-[var(--color-ink)]">
            Describe the mood. Keep the ranking local.
          </h1>
        </div>
        {initialMemory ? (
          <div className="rounded-[24px] bg-white/65 p-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-[var(--color-ink)]">Active memory</p>
                <p className="mt-1 line-clamp-3 text-sm leading-6 text-[var(--color-muted)]">
                  {initialMemory}
                </p>
              </div>
              <Link
                href="/settings"
                className="rounded-full border border-black/10 bg-white/80 px-3 py-2 text-sm font-medium text-[var(--color-ink)]"
              >
                Edit
              </Link>
            </div>
          </div>
        ) : null}
        {recentPrompts.length > 0 ? (
          <div className="space-y-3">
            <div className="text-sm font-medium text-[var(--color-ink)]">Recent prompts</div>
            <div className="flex flex-wrap gap-2">
              {recentPrompts.map((recentPrompt) => (
                <button
                  key={recentPrompt.id}
                  type="button"
                  onClick={() => setPrompt(recentPrompt.prompt)}
                  className="rounded-full border border-black/10 bg-white/75 px-3 py-2 text-left text-sm text-[var(--color-muted)] transition hover:border-[var(--color-accent)] hover:text-[var(--color-ink)]"
                >
                  {recentPrompt.prompt}
                </button>
              ))}
            </div>
          </div>
        ) : null}
        <Textarea
          value={prompt}
          onChange={(event) => setPrompt(event.target.value)}
          className="min-h-32"
        />
        <div className="flex flex-wrap gap-3">
          <Button disabled={isParsing} onClick={parsePrompt}>
            <Wand2 className="h-4 w-4" />
            {isParsing ? "Parsing..." : "Parse Prompt"}
          </Button>
          <Button variant="secondary" disabled={isPreviewing} onClick={previewPlaylist}>
            <Sparkles className="h-4 w-4" />
            {isPreviewing ? "Ranking..." : "Preview Playlist"}
          </Button>
        </div>
        {parserWarning ? (
          <div className="rounded-3xl bg-[var(--color-accent-soft)] px-4 py-3 text-sm text-[var(--color-ink)]">
            {parserWarning}
          </div>
        ) : null}
        {parserMeta ? (
          <div className="rounded-[24px] bg-white/65 px-4 py-3 text-sm text-[var(--color-muted)]">
            Parser mode: <span className="font-medium text-[var(--color-ink)]">{parserMeta.parserMode}</span>
            {" • "}
            Provider: <span className="font-medium text-[var(--color-ink)]">{parserMeta.provider}</span>
            {" • "}
            Memory:{" "}
            <span className="font-medium text-[var(--color-ink)]">
              {parserMeta.memoryApplied ? "applied" : "not applied"}
            </span>
          </div>
        ) : null}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <label className="text-sm font-medium text-[var(--color-ink)]">Playlist name</label>
            <span className="text-xs text-[var(--color-muted)]">{selectedCount} selected</span>
          </div>
          <Input value={playlistName} onChange={(event) => setPlaylistName(event.target.value)} />
        </div>
        <Button disabled={isCreating || selectedIds.length === 0 || !parsedQuery} onClick={createPlaylist}>
          {isCreating ? "Creating on Spotify..." : "Create Spotify Playlist"}
        </Button>
        {createdPlaylistUrl ? (
          <a
            href={createdPlaylistUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex rounded-full bg-[var(--color-ink)] px-4 py-2 text-sm font-medium text-[var(--color-paper)]"
          >
            Open playlist in Spotify
          </a>
        ) : null}
      </Card>

      <div className="space-y-6">
        <Card className="space-y-4">
          <div>
            <p className="text-sm uppercase tracking-[0.24em] text-[var(--color-muted)]">Structured JSON</p>
            <h2 className="mt-1 text-xl font-semibold tracking-tight text-[var(--color-ink)]">
              Parsed filters
            </h2>
          </div>
          <pre className="max-h-[420px] overflow-auto rounded-[24px] bg-[var(--color-ink)] p-4 text-xs text-[#d7efe4]">
            {JSON.stringify(parsedQuery, null, 2)}
          </pre>
        </Card>

        <Card className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm uppercase tracking-[0.24em] text-[var(--color-muted)]">Preview</p>
              <h2 className="mt-1 text-xl font-semibold tracking-tight text-[var(--color-ink)]">
                Ranked matches
              </h2>
            </div>
            {results.length > 0 ? (
              <Button
                variant="secondary"
                size="sm"
                onClick={() =>
                  setSelectedIds((current) =>
                    current.length === results.length ? [] : results.map((result) => result.trackId),
                  )
                }
              >
                {selectedIds.length === results.length ? "Clear selection" : "Select all"}
              </Button>
            ) : null}
          </div>
          <div className="space-y-3">
            {results.length === 0 ? (
              <p className="rounded-3xl bg-white/60 px-4 py-5 text-sm text-[var(--color-muted)]">
                No preview yet. Parse the prompt and rank your local library.
              </p>
            ) : (
              results.map((result) => {
                const checked = selectedIds.includes(result.trackId);

                return (
                  <label
                    key={result.trackId}
                    className="flex cursor-pointer gap-3 rounded-3xl border border-black/8 bg-white/70 p-4"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(event) =>
                        setSelectedIds((current) =>
                          event.target.checked
                            ? [...current, result.trackId]
                            : current.filter((id) => id !== result.trackId),
                        )
                      }
                      className="mt-1 h-4 w-4"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-medium text-[var(--color-ink)]">{result.title}</p>
                        <span className="rounded-full bg-[var(--color-accent-soft)] px-2.5 py-1 text-xs font-medium text-[var(--color-ink)]">
                          Score {result.score}
                        </span>
                      </div>
                      <p className="mt-1 text-sm text-[var(--color-muted)]">
                        {result.artists.join(", ")}
                        {result.album ? ` • ${result.album}` : ""}
                        {result.year ? ` • ${result.year}` : ""}
                      </p>
                      <ul className="mt-2 flex flex-wrap gap-2">
                        {result.reasons.map((reason) => (
                          <li
                            key={`${result.trackId}-${reason}`}
                            className="rounded-full bg-[#eff4ea] px-2.5 py-1 text-xs text-[var(--color-muted)]"
                          >
                            {reason}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </label>
                );
              })
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}

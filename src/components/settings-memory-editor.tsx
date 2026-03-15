"use client";

import { Brain, Save } from "lucide-react";
import { useState, useTransition } from "react";
import Link from "next/link";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";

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

export function SettingsMemoryEditor({ initialContent }: { initialContent: string }) {
  const [content, setContent] = useState(initialContent);
  const [isPending, startTransition] = useTransition();

  return (
    <Card className="space-y-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm uppercase tracking-[0.24em] text-[var(--color-muted)]">Memory</p>
          <h2 className="mt-1 text-3xl font-semibold tracking-tight text-[var(--color-ink)]">
            Persistent AI context
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-[var(--color-muted)]">
            Save stable preferences here and TagTunes will reuse them across sessions when parsing
            prompts through the configured LLM provider.
          </p>
        </div>
        <div className="hidden rounded-full bg-[var(--color-accent-soft)] px-3 py-2 text-xs font-medium text-[var(--color-ink)] md:inline-flex">
          Server-persisted
        </div>
      </div>

      <div className="rounded-[24px] bg-white/60 p-4 text-sm text-[var(--color-muted)]">
        Example: “I mostly want Hindi, Punjabi, and late-night acoustic songs. Prefer introspective
        playlists around 20 tracks. Favor Arijit Singh, Prateek Kuhad, and monsoon moods.”
      </div>

      <Textarea
        value={content}
        onChange={(event) => setContent(event.target.value)}
        className="min-h-40"
        placeholder="Describe your stable taste, default languages, favorite artists, or playlist constraints."
      />

      <div className="flex flex-wrap items-center gap-3">
        <Button
          disabled={isPending}
          onClick={() => {
            startTransition(async () => {
              const response = await fetch("/api/memory", {
                method: "PUT",
                headers: {
                  "Content-Type": "application/json",
                },
                body: JSON.stringify({
                  content,
                }),
              });
              const payload = await response.json();

              if (!response.ok) {
                toast.error(getErrorMessage(payload, "Could not save memory."));
                return;
              }

              setContent(payload.content ?? "");
              toast.success(payload.content ? "Memory saved." : "Memory cleared.");
            });
          }}
        >
          <Save className="h-4 w-4" />
          {isPending ? "Saving..." : "Save Memory"}
        </Button>
        <Button variant="secondary" disabled={isPending} onClick={() => setContent("")}>
          Clear editor
        </Button>
        <Link
          href="/generate"
          className="inline-flex items-center gap-2 rounded-full border border-black/10 bg-white/70 px-4 py-2 text-sm font-medium text-[var(--color-ink)]"
        >
          <Brain className="h-4 w-4" />
          Test it in Generate
        </Link>
      </div>
    </Card>
  );
}

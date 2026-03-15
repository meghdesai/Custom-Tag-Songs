"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { Check, Search, X } from "lucide-react";
import { useDeferredValue, useEffect, useMemo, useState, useTransition } from "react";
import { toast } from "sonner";

import { TagPicker, type TagOption } from "@/components/tag-picker";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

type LibraryTrack = {
  id: string;
  spotifyTrackId: string;
  spotifyUri: string;
  title: string;
  artists: string[];
  album: string | null;
  year: number | null;
  language: string | null;
  explicit: boolean;
  durationMs: number;
  popularity: number | null;
  tags: TagOption[];
  note: string | null;
  sources: string[];
  rawJson: unknown;
};

type LibraryData = {
  tracks: LibraryTrack[];
  tags: TagOption[];
};

type LibraryClientProps = {
  initialData: LibraryData;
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

export function LibraryClient({ initialData }: LibraryClientProps) {
  const [tracks, setTracks] = useState(initialData.tracks);
  const [tags, setTags] = useState(initialData.tags);
  const [filters, setFilters] = useState({
    q: "",
    artist: "",
    year: "",
    tag: "",
    tagged: "all",
  });
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [detailTrackId, setDetailTrackId] = useState<string | null>(null);
  const [isRefreshing, startRefreshTransition] = useTransition();
  const deferredQuery = useDeferredValue(filters.q);

  const detailTrack = useMemo(
    () => tracks.find((track) => track.id === detailTrackId) ?? null,
    [detailTrackId, tracks],
  );

  const loadLibrary = (nextFilters = filters) => {
    startRefreshTransition(async () => {
      const params = new URLSearchParams();

      if (nextFilters.q) params.set("q", nextFilters.q);
      if (nextFilters.artist) params.set("artist", nextFilters.artist);
      if (nextFilters.year) params.set("year", nextFilters.year);
      if (nextFilters.tag) params.set("tag", nextFilters.tag);
      if (nextFilters.tagged && nextFilters.tagged !== "all") params.set("tagged", nextFilters.tagged);

      const response = await fetch(`/api/library?${params.toString()}`, {
        cache: "no-store",
      });
      const payload = (await response.json()) as LibraryData & { error?: string };

      if (!response.ok) {
        toast.error(getErrorMessage(payload, "Could not refresh your library."));
        return;
      }

      setTracks(payload.tracks);
      setTags(payload.tags);
      setSelectedIds((current) => current.filter((id) => payload.tracks.some((track) => track.id === id)));
    });
  };

  useEffect(() => {
    loadLibrary({
      ...filters,
      q: deferredQuery,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deferredQuery, filters.artist, filters.year, filters.tag, filters.tagged]);

  const selectedCount = selectedIds.length;
  const allVisibleSelected = tracks.length > 0 && selectedIds.length === tracks.length;

  const applyTagAction = async (trackIds: string[], tagName: string, action: "add" | "remove") => {
    const response = await fetch("/api/tracks/bulk-tag", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        trackIds,
        tagNames: [tagName],
        action,
      }),
    });
    const payload = await response.json();

    if (!response.ok) {
      toast.error(getErrorMessage(payload, "Tag update failed."));
      return;
    }

    toast.success(action === "add" ? `Added ${tagName}.` : `Removed ${tagName}.`);
    loadLibrary();
  };

  const createOrReuseTag = async (candidate: { id?: string; name: string; color?: string | null }) => {
    if (candidate.id) {
      return {
        id: candidate.id,
        name: candidate.name,
        color: candidate.color ?? null,
      };
    }

    const response = await fetch("/api/tags", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        name: candidate.name,
      }),
    });
    const payload = await response.json();

    if (!response.ok) {
      throw new Error(getErrorMessage(payload, "Could not create the tag."));
    }

    const nextTag = {
      id: payload.id,
      name: payload.name,
      color: payload.color,
    };

    setTags((current) =>
      [...current.filter((tag) => tag.id !== nextTag.id), nextTag].sort((left, right) =>
        left.name.localeCompare(right.name),
      ),
    );

    return nextTag;
  };

  return (
    <div className="space-y-6">
      <Card className="space-y-5">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
          <div>
            <p className="text-sm uppercase tracking-[0.24em] text-[var(--color-muted)]">Library</p>
            <h1 className="mt-1 text-3xl font-semibold tracking-tight text-[var(--color-ink)]">
              Search, inspect, and tag imported songs
            </h1>
          </div>
          <div className="flex flex-wrap gap-3">
            <div className="relative min-w-[240px] flex-1">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-muted)]" />
              <Input
                value={filters.q}
                onChange={(event) => setFilters((current) => ({ ...current, q: event.target.value }))}
                placeholder="Search title, artist, album, tag, note"
                className="pl-10"
              />
            </div>
            <Input
              value={filters.artist}
              onChange={(event) => setFilters((current) => ({ ...current, artist: event.target.value }))}
              placeholder="Artist"
              className="w-full md:w-44"
            />
            <Input
              value={filters.year}
              onChange={(event) => setFilters((current) => ({ ...current, year: event.target.value }))}
              placeholder="Year"
              className="w-full md:w-28"
            />
            <select
              value={filters.tag}
              onChange={(event) => setFilters((current) => ({ ...current, tag: event.target.value }))}
              className="h-11 rounded-2xl border border-black/10 bg-white/80 px-4 text-sm text-[var(--color-ink)] outline-none"
            >
              <option value="">All tags</option>
              {tags.map((tag) => (
                <option key={tag.id} value={tag.id}>
                  {tag.name}
                </option>
              ))}
            </select>
            <select
              value={filters.tagged}
              onChange={(event) => setFilters((current) => ({ ...current, tagged: event.target.value }))}
              className="h-11 rounded-2xl border border-black/10 bg-white/80 px-4 text-sm text-[var(--color-ink)] outline-none"
            >
              <option value="all">All tracks</option>
              <option value="tagged">Tagged only</option>
              <option value="untagged">Untagged only</option>
            </select>
          </div>
        </div>

        {selectedCount > 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-[var(--color-accent-soft)] px-4 py-3">
            <div className="text-sm text-[var(--color-ink)]">
              {selectedCount} track{selectedCount === 1 ? "" : "s"} selected
            </div>
            <div className="flex flex-wrap gap-2">
              <TagPicker
                tags={tags}
                triggerLabel="Bulk add tag"
                onSelect={async (tag) => {
                  await applyTagAction(selectedIds, tag.name, "add");
                }}
              />
              <TagPicker
                tags={tags}
                triggerLabel="Bulk remove tag"
                onSelect={async (tag) => {
                  await applyTagAction(selectedIds, tag.name, "remove");
                }}
              />
            </div>
          </div>
        ) : null}

        <div className="overflow-hidden rounded-[28px] border border-black/8 bg-white/60">
          <div className="overflow-x-auto">
            <table className="min-w-full table-fixed">
              <thead className="bg-[#eef4ec] text-left text-xs uppercase tracking-[0.18em] text-[var(--color-muted)]">
                <tr>
                  <th className="w-12 px-4 py-3">
                    <input
                      type="checkbox"
                      checked={allVisibleSelected}
                      onChange={(event) =>
                        setSelectedIds(event.target.checked ? tracks.map((track) => track.id) : [])
                      }
                    />
                  </th>
                  <th className="px-4 py-3">Title</th>
                  <th className="px-4 py-3">Artist</th>
                  <th className="px-4 py-3">Album</th>
                  <th className="px-4 py-3">Year</th>
                  <th className="px-4 py-3">Source</th>
                  <th className="px-4 py-3">Tags</th>
                  <th className="px-4 py-3">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/6 text-sm text-[var(--color-ink)]">
                {tracks.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-14 text-center text-[var(--color-muted)]">
                      {isRefreshing
                        ? "Refreshing your library..."
                        : "No songs match these filters yet. Sync Spotify or clear a filter."}
                    </td>
                  </tr>
                ) : (
                  tracks.map((track) => {
                    const checked = selectedIds.includes(track.id);

                    return (
                      <tr key={track.id} className="align-top">
                        <td className="px-4 py-4">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(event) =>
                              setSelectedIds((current) =>
                                event.target.checked
                                  ? [...current, track.id]
                                  : current.filter((id) => id !== track.id),
                              )
                            }
                          />
                        </td>
                        <td className="px-4 py-4">
                          <button
                            type="button"
                            onClick={() => setDetailTrackId(track.id)}
                            className="text-left font-medium text-[var(--color-ink)] hover:text-[var(--color-accent)]"
                          >
                            {track.title}
                          </button>
                          {track.language ? (
                            <div className="mt-2 text-xs text-[var(--color-muted)]">{track.language}</div>
                          ) : null}
                        </td>
                        <td className="px-4 py-4 text-[var(--color-muted)]">{track.artists.join(", ")}</td>
                        <td className="px-4 py-4 text-[var(--color-muted)]">{track.album ?? "—"}</td>
                        <td className="px-4 py-4 text-[var(--color-muted)]">{track.year ?? "—"}</td>
                        <td className="px-4 py-4">
                          <div className="flex flex-wrap gap-2">
                            {track.sources.map((source) => (
                              <Badge key={`${track.id}-${source}`}>{source}</Badge>
                            ))}
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          <div className="flex flex-wrap gap-2">
                            {track.tags.map((tag) => (
                              <span
                                key={tag.id}
                                className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium text-[var(--color-ink)]"
                                style={{ backgroundColor: tag.color ?? "#e6f0ea" }}
                              >
                                {tag.name}
                                <button
                                  type="button"
                                  onClick={() => {
                                    void applyTagAction([track.id], tag.name, "remove");
                                  }}
                                >
                                  <X className="h-3 w-3" />
                                </button>
                              </span>
                            ))}
                            <TagPicker
                              tags={tags}
                              onSelect={async (tag) => {
                                await applyTagAction([track.id], tag.name, "add");
                              }}
                            />
                          </div>
                        </td>
                        <td className="px-4 py-4 text-[var(--color-muted)]">
                          {track.note ? (
                            <div className="max-w-xs truncate">{track.note}</div>
                          ) : (
                            <span className="text-xs uppercase tracking-[0.18em] text-[var(--color-muted)]">
                              No note
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </Card>

      <TrackDetailDialog
        track={detailTrack}
        tags={tags}
        onClose={() => setDetailTrackId(null)}
        onSaved={() => {
          setDetailTrackId(null);
          loadLibrary();
        }}
        onCreateTag={createOrReuseTag}
      />
    </div>
  );
}

function TrackDetailDialog({
  track,
  tags,
  onClose,
  onSaved,
  onCreateTag,
}: {
  track: LibraryTrack | null;
  tags: TagOption[];
  onClose: () => void;
  onSaved: () => void;
  onCreateTag: (tag: { id?: string; name: string; color?: string | null }) => Promise<TagOption>;
}) {
  return (
    <Dialog.Root open={Boolean(track)} onOpenChange={(open) => (!open ? onClose() : null)}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm" />
        <Dialog.Content className="fixed inset-y-0 right-0 z-50 h-full w-full max-w-2xl overflow-y-auto bg-[var(--color-paper)] p-6 shadow-[0_24px_80px_rgba(12,33,32,0.25)]">
          {track ? (
            <TrackDetailContent
              key={track.id}
              track={track}
              tags={tags}
              onClose={onClose}
              onSaved={onSaved}
              onCreateTag={onCreateTag}
            />
          ) : null}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function TrackDetailContent({
  track,
  tags,
  onClose,
  onSaved,
  onCreateTag,
}: {
  track: LibraryTrack;
  tags: TagOption[];
  onClose: () => void;
  onSaved: () => void;
  onCreateTag: (tag: { id?: string; name: string; color?: string | null }) => Promise<TagOption>;
}) {
  const [language, setLanguage] = useState(track.language ?? "");
  const [note, setNote] = useState(track.note ?? "");
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>(track.tags.map((tag) => tag.id));
  const [isPending, startTransition] = useTransition();

  const selectedTags = useMemo(
    () => tags.filter((tag) => selectedTagIds.includes(tag.id)),
    [selectedTagIds, tags],
  );

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <Dialog.Title className="text-2xl font-semibold tracking-tight text-[var(--color-ink)]">
            {track.title}
          </Dialog.Title>
          <Dialog.Description className="mt-2 text-sm text-[var(--color-muted)]">
            {track.artists.join(", ")}
            {track.album ? ` • ${track.album}` : ""}
            {track.year ? ` • ${track.year}` : ""}
          </Dialog.Description>
        </div>
        <Dialog.Close asChild>
          <button className="rounded-full bg-white/80 p-2 text-[var(--color-muted)]" onClick={onClose}>
            <X className="h-4 w-4" />
          </button>
        </Dialog.Close>
      </div>

      <Card className="space-y-4 p-5">
        <div>
          <label className="text-sm font-medium text-[var(--color-ink)]">Language</label>
          <Input
            value={language}
            onChange={(event) => setLanguage(event.target.value)}
            placeholder="Hindi, Punjabi, Instrumental..."
            className="mt-2"
          />
        </div>
        <div>
          <label className="text-sm font-medium text-[var(--color-ink)]">Note</label>
          <Textarea
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Why does this track belong in a certain mood or memory?"
            className="mt-2"
          />
        </div>
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <label className="text-sm font-medium text-[var(--color-ink)]">Tags</label>
            <TagPicker
              tags={tags}
              onSelect={async (candidate) => {
                const resolved = await onCreateTag(candidate);
                setSelectedTagIds((current) =>
                  current.includes(resolved.id) ? current : [...current, resolved.id],
                );
              }}
            />
          </div>
          <div className="flex flex-wrap gap-2">
            {selectedTags.length === 0 ? (
              <p className="text-sm text-[var(--color-muted)]">No tags selected yet.</p>
            ) : (
              selectedTags.map((tag) => (
                <span
                  key={tag.id}
                  className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium text-[var(--color-ink)]"
                  style={{ backgroundColor: tag.color ?? "#e6f0ea" }}
                >
                  {tag.name}
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedTagIds((current) => current.filter((tagId) => tagId !== tag.id))
                    }
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))
            )}
          </div>
        </div>
        <Button
          disabled={isPending}
          onClick={() => {
            startTransition(async () => {
              const response = await fetch(`/api/tracks/${track.id}`, {
                method: "PATCH",
                headers: {
                  "Content-Type": "application/json",
                },
                body: JSON.stringify({
                  language,
                  note,
                  tagIds: selectedTagIds,
                }),
              });
              const payload = await response.json();

              if (!response.ok) {
                toast.error(getErrorMessage(payload, "Track update failed."));
                return;
              }

              toast.success("Track details saved.");
              onSaved();
            });
          }}
        >
          <Check className="h-4 w-4" />
          {isPending ? "Saving..." : "Save changes"}
        </Button>
      </Card>

      <Card className="space-y-3 p-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-sm uppercase tracking-[0.18em] text-[var(--color-muted)]">Metadata</p>
            <h3 className="mt-1 text-lg font-semibold text-[var(--color-ink)]">Raw Spotify payload</h3>
          </div>
          <a
            href={`https://open.spotify.com/track/${track.spotifyTrackId}`}
            target="_blank"
            rel="noreferrer"
            className="rounded-full bg-[var(--color-ink)] px-3 py-2 text-sm font-medium text-[var(--color-paper)]"
          >
            Open in Spotify
          </a>
        </div>
        <pre className="max-h-[360px] overflow-auto rounded-[24px] bg-[var(--color-ink)] p-4 text-xs text-[#d7efe4]">
          {JSON.stringify(track.rawJson, null, 2)}
        </pre>
      </Card>
    </div>
  );
}

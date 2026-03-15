"use client";

import { ListMusic, RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

type PlaylistSummary = {
  id: string;
  name: string;
  ownerSpotifyUserId: string | null;
  ownerDisplayName: string | null;
  imageUrl: string | null;
  trackCount: number;
  importedAt: string | null;
  alreadyImported: boolean;
  collaborative: boolean;
  public: boolean | null;
  isOwnedByCurrentUser: boolean;
  canImportItems: boolean;
  importWarning: string | null;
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

export function DashboardSyncPanel() {
  const router = useRouter();
  const [playlists, setPlaylists] = useState<PlaylistSummary[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isSyncPending, startSyncTransition] = useTransition();
  const [isPlaylistPending, startPlaylistTransition] = useTransition();

  const loadPlaylists = () => {
    startPlaylistTransition(async () => {
      const response = await fetch("/api/import/playlists", {
        cache: "no-store",
      });
      const payload = (await response.json()) as { playlists?: PlaylistSummary[]; error?: string };

      if (!response.ok) {
        toast.error(getErrorMessage(payload, "Failed to load playlists."));
        return;
      }

      setPlaylists(payload.playlists ?? []);
      toast.success("Spotify playlists loaded.");
    });
  };

  const importSelectedPlaylists = () => {
    if (selectedIds.length === 0) {
      toast.error("Select at least one playlist.");
      return;
    }

    startPlaylistTransition(async () => {
      let metadataOnlyCount = 0;

      for (const playlistId of selectedIds) {
        const response = await fetch(`/api/import/playlist/${playlistId}`, {
          method: "POST",
        });
        const payload = await response.json();

        if (!response.ok) {
          toast.error(getErrorMessage(payload, "A playlist import failed."));
          return;
        }

        if (payload.importMode === "metadata_only") {
          metadataOnlyCount += 1;
        }
      }

      toast.success(
        metadataOnlyCount > 0
          ? `Imported ${selectedIds.length - metadataOnlyCount} playlist${selectedIds.length - metadataOnlyCount === 1 ? "" : "s"} with items and saved ${metadataOnlyCount} playlist${metadataOnlyCount === 1 ? "" : "s"} as metadata only.`
          : `Imported ${selectedIds.length} playlist${selectedIds.length === 1 ? "" : "s"}.`,
      );
      setSelectedIds([]);
      router.refresh();
      loadPlaylists();
    });
  };

  return (
    <Card className="space-y-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p className="text-sm uppercase tracking-[0.24em] text-[var(--color-muted)]">Sync</p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight text-[var(--color-ink)]">
            Pull your Spotify library into TagTunes
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-[var(--color-muted)]">
            Saved tracks become your baseline library. Playlists import as extra local sources so you
            can blend personal tags with Spotify metadata.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button
            disabled={isSyncPending}
            onClick={() => {
              startSyncTransition(async () => {
                const response = await fetch("/api/import/saved-tracks", {
                  method: "POST",
                });
                const payload = await response.json();

                if (!response.ok) {
                  toast.error(getErrorMessage(payload, "Saved track sync failed."));
                  return;
                }

                toast.success(`Imported ${payload.imported ?? 0} saved tracks.`);
                router.refresh();
              });
            }}
          >
            <RefreshCw className={`h-4 w-4 ${isSyncPending ? "animate-spin" : ""}`} />
            {isSyncPending ? "Syncing..." : "Sync Saved Tracks"}
          </Button>
          <Button variant="secondary" disabled={isPlaylistPending} onClick={loadPlaylists}>
            <ListMusic className="h-4 w-4" />
            {isPlaylistPending ? "Loading..." : "Load Playlists"}
          </Button>
        </div>
      </div>

      {playlists.length > 0 ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-[var(--color-muted)]">
              Choose the playlists you want to import or refresh locally.
            </p>
            <Button variant="secondary" onClick={importSelectedPlaylists} disabled={isPlaylistPending}>
              Import Selected
            </Button>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {playlists.map((playlist) => {
              const checked = selectedIds.includes(playlist.id);

              return (
                <label
                  key={playlist.id}
                  className="flex cursor-pointer items-start gap-3 rounded-3xl border border-black/8 bg-white/70 p-4 transition hover:border-[var(--color-accent)]"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(event) => {
                      setSelectedIds((current) =>
                        event.target.checked
                          ? [...current, playlist.id]
                          : current.filter((id) => id !== playlist.id),
                      );
                    }}
                    className="mt-1 h-4 w-4 rounded border-black/20 text-[var(--color-ink)]"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate font-medium text-[var(--color-ink)]">{playlist.name}</p>
                      {playlist.alreadyImported ? <Badge>Imported</Badge> : null}
                    </div>
                    <p className="mt-1 text-sm text-[var(--color-muted)]">
                      {playlist.trackCount} tracks
                      {playlist.ownerDisplayName
                        ? ` • owner ${playlist.ownerDisplayName}`
                        : playlist.ownerSpotifyUserId
                          ? ` • owner ${playlist.ownerSpotifyUserId}`
                          : ""}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {playlist.isOwnedByCurrentUser ? <Badge>Owned</Badge> : <Badge>Followed</Badge>}
                      {playlist.collaborative ? <Badge>Collaborative</Badge> : null}
                      {playlist.public === false ? <Badge>Private</Badge> : null}
                    </div>
                    {playlist.importWarning ? (
                      <p className="mt-2 text-sm text-[#8f5a1a]">{playlist.importWarning}</p>
                    ) : null}
                  </div>
                </label>
              );
            })}
          </div>
        </div>
      ) : null}
    </Card>
  );
}

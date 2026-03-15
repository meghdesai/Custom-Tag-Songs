"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

type ManagedTag = {
  id: string;
  name: string;
  color: string | null;
  trackCount: number;
};

type TagManagerProps = {
  initialTags: ManagedTag[];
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

export function TagManager({ initialTags }: TagManagerProps) {
  const [tags, setTags] = useState(initialTags);
  const [draftName, setDraftName] = useState("");
  const [draftColor, setDraftColor] = useState("#8fcdb6");
  const [isPending, startTransition] = useTransition();

  const createTag = () => {
    if (!draftName.trim()) {
      toast.error("Enter a tag name first.");
      return;
    }

    startTransition(async () => {
      const response = await fetch("/api/tags", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: draftName,
          color: draftColor,
        }),
      });
      const payload = await response.json();

      if (!response.ok) {
        toast.error(getErrorMessage(payload, "Could not create the tag."));
        return;
      }

      setTags((current) => {
        const next = [
          {
            id: payload.id,
            name: payload.name,
            color: payload.color,
            trackCount: payload.trackCount ?? 0,
          },
          ...current.filter((tag) => tag.id !== payload.id),
        ];

        return next.sort((left, right) => left.name.localeCompare(right.name));
      });
      setDraftName("");
      toast.success(`Created ${payload.name}.`);
    });
  };

  return (
    <div className="space-y-6">
      <Card className="space-y-4">
        <div>
          <p className="text-sm uppercase tracking-[0.24em] text-[var(--color-muted)]">New tag</p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight text-[var(--color-ink)]">
            Add tags you can reuse everywhere
          </h2>
        </div>
        <div className="grid gap-3 md:grid-cols-[1fr_120px_auto]">
          <Input
            placeholder="nostalgic, driving, study, monsoon..."
            value={draftName}
            onChange={(event) => setDraftName(event.target.value)}
          />
          <Input type="color" value={draftColor} onChange={(event) => setDraftColor(event.target.value)} />
          <Button disabled={isPending} onClick={createTag}>
            Create Tag
          </Button>
        </div>
      </Card>

      <div className="grid gap-4">
        {tags.map((tag) => (
          <TagRow
            key={tag.id}
            tag={tag}
            onChange={(nextTag) =>
              setTags((current) =>
                current
                  .map((item) => (item.id === nextTag.id ? nextTag : item))
                  .sort((left, right) => left.name.localeCompare(right.name)),
              )
            }
            onDelete={(tagId) => setTags((current) => current.filter((item) => item.id !== tagId))}
          />
        ))}
      </div>
    </div>
  );
}

function TagRow({
  tag,
  onChange,
  onDelete,
}: {
  tag: ManagedTag;
  onChange: (tag: ManagedTag) => void;
  onDelete: (tagId: string) => void;
}) {
  const [name, setName] = useState(tag.name);
  const [color, setColor] = useState(tag.color ?? "#8fcdb6");
  const [isPending, startTransition] = useTransition();

  return (
    <Card className="grid gap-4 md:grid-cols-[1fr_120px_auto_auto] md:items-center">
      <div>
        <p className="text-xs uppercase tracking-[0.18em] text-[var(--color-muted)]">
          Used on {tag.trackCount} track{tag.trackCount === 1 ? "" : "s"}
        </p>
        <Input value={name} onChange={(event) => setName(event.target.value)} className="mt-2" />
      </div>
      <Input type="color" value={color} onChange={(event) => setColor(event.target.value)} />
      <Button
        variant="secondary"
        disabled={isPending}
        onClick={() => {
          startTransition(async () => {
            const response = await fetch(`/api/tags/${tag.id}`, {
              method: "PATCH",
              headers: {
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                name,
                color,
              }),
            });
            const payload = await response.json();

            if (!response.ok) {
              toast.error(getErrorMessage(payload, "Could not update the tag."));
              return;
            }

            onChange({
              ...tag,
              name: payload.name,
              color: payload.color,
            });
            toast.success("Tag updated.");
          });
        }}
      >
        Save
      </Button>
      <Button
        variant="ghost"
        disabled={isPending}
        onClick={() => {
          startTransition(async () => {
            const response = await fetch(`/api/tags/${tag.id}`, {
              method: "DELETE",
            });
            const payload = await response.json();

            if (!response.ok) {
              toast.error(getErrorMessage(payload, "Could not delete the tag."));
              return;
            }

            onDelete(tag.id);
            toast.success("Tag deleted.");
          });
        }}
      >
        Delete
      </Button>
    </Card>
  );
}

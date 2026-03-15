"use client";

import * as Popover from "@radix-ui/react-popover";
import { Command } from "cmdk";
import { Plus, Tag as TagIcon } from "lucide-react";
import { useMemo, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { normalizeText } from "@/lib/normalization";

export type TagOption = {
  id: string;
  name: string;
  color: string | null;
};

type TagPickerProps = {
  tags: TagOption[];
  triggerLabel?: string;
  onSelect: (tag: { id?: string; name: string; color?: string | null }) => Promise<void> | void;
};

export function TagPicker({ tags, triggerLabel = "Add tag", onSelect }: TagPickerProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  const filteredTags = useMemo(() => {
    const normalizedQuery = normalizeText(query);

    if (!normalizedQuery) {
      return tags.slice(0, 12);
    }

    return tags.filter((tag) => normalizeText(tag.name).includes(normalizedQuery)).slice(0, 12);
  }, [query, tags]);

  const exactMatch = tags.find((tag) => normalizeText(tag.name) === normalizeText(query));
  const canCreate = query.trim().length > 0 && !exactMatch;

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <Button variant="secondary" size="sm" className="h-8 px-3 text-xs">
          <Plus className="h-3.5 w-3.5" />
          {triggerLabel}
        </Button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          sideOffset={8}
          className="z-50 w-72 rounded-[24px] border border-black/8 bg-[var(--color-paper)] p-2 shadow-[0_32px_90px_rgba(12,33,32,0.18)]"
        >
          <Command className="rounded-[20px]">
            <div className="flex items-center gap-2 rounded-2xl border border-black/8 bg-white/70 px-3">
              <TagIcon className="h-4 w-4 text-[var(--color-muted)]" />
              <Command.Input
                value={query}
                onValueChange={setQuery}
                placeholder="Search or create a tag"
                className="h-11 w-full bg-transparent text-sm outline-none placeholder:text-[var(--color-muted)]"
              />
            </div>
            <Command.List className="mt-2 max-h-64 overflow-auto">
              <Command.Empty className="px-3 py-4 text-sm text-[var(--color-muted)]">
                No matching tags.
              </Command.Empty>
              {filteredTags.map((tag) => (
                <Command.Item
                  key={tag.id}
                  value={tag.name}
                  onSelect={async () => {
                    await onSelect(tag);
                    setQuery("");
                    setOpen(false);
                  }}
                  className="flex cursor-pointer items-center justify-between rounded-2xl px-3 py-2 text-sm text-[var(--color-ink)] data-[selected=true]:bg-[var(--color-accent-soft)]"
                >
                  <span>{tag.name}</span>
                  {tag.color ? (
                    <Badge style={{ backgroundColor: tag.color, color: "#102021" }}>{tag.color}</Badge>
                  ) : null}
                </Command.Item>
              ))}
              {canCreate ? (
                <Command.Item
                  value={`create-${query}`}
                  onSelect={async () => {
                    await onSelect({
                      name: query.trim(),
                    });
                    setQuery("");
                    setOpen(false);
                  }}
                  className="mt-1 flex cursor-pointer items-center gap-2 rounded-2xl px-3 py-2 text-sm text-[var(--color-ink)] data-[selected=true]:bg-[var(--color-accent-soft)]"
                >
                  <Plus className="h-4 w-4" />
                  Create “{query.trim()}”
                </Command.Item>
              ) : null}
            </Command.List>
          </Command>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

import type { InputHTMLAttributes } from "react";

import { cn } from "@/lib/utils";

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        "h-11 w-full rounded-2xl border border-black/10 bg-white/80 px-4 text-sm text-[var(--color-ink)] outline-none ring-0 placeholder:text-[var(--color-muted)] focus:border-[var(--color-accent)]",
        className,
      )}
      {...props}
    />
  );
}

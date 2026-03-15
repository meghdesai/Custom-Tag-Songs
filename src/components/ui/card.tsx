import type { HTMLAttributes } from "react";

import { cn } from "@/lib/utils";

export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-[28px] border border-black/8 bg-white/72 p-6 shadow-[0_24px_80px_rgba(12,33,32,0.08)] backdrop-blur",
        className,
      )}
      {...props}
    />
  );
}

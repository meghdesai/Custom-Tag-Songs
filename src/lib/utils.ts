import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function jsonError(message: string, status = 400, details?: unknown) {
  return Response.json(
    {
      error: message,
      details,
    },
    { status },
  );
}

export function extractYear(value?: string | null) {
  if (!value) {
    return null;
  }

  const match = value.match(/\d{4}/);
  return match ? Number(match[0]) : null;
}

export function uniqueStrings(values: string[]) {
  return [...new Set(values)];
}

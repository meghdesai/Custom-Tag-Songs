"use client";

import { Toaster } from "sonner";

export function Providers() {
  return (
    <Toaster
      position="top-right"
      richColors
      toastOptions={{
        style: {
          borderRadius: "20px",
        },
      }}
    />
  );
}

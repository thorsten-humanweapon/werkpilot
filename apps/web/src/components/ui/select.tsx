import * as React from "react";
import { cn } from "@/lib/utils";

/** Native select styled like Input (keyboard friendly, no extra dependency). */
export function Select({ className, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        "flex h-10 w-full rounded-md border border-neutral-200 bg-white px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 disabled:opacity-50",
        className,
      )}
      {...props}
    />
  );
}

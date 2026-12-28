"use client";

import React from "react";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function GlobalError({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-obsidian px-4">
      <div className="glass-card max-w-md rounded-card p-8 text-center">
        <AlertTriangle className="mx-auto mb-3 h-10 w-10 text-danger" />
        <h2 className="text-lg font-bold text-white">Unexpected Error</h2>
        <p className="mt-2 text-sm text-muted">{error.message}</p>
        <div className="mt-5 flex justify-center gap-3">
          <Button variant="outline" onClick={() => (window.location.href = "/")}>Home</Button>
          <Button onClick={reset}>Retry</Button>
        </div>
      </div>
    </div>
  );
}

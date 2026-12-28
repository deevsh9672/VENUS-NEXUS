"use client";

import React, { useState } from "react";
import { Check, Copy } from "lucide-react";
import { toast } from "sonner";
import { Button } from "./button";

export function CopyButton({
  value,
  label = "Copy",
  variant = "outline",
  size = "sm",
  iconOnly = false,
}: {
  value: string;
  label?: string;
  variant?: "gold" | "outline" | "ghost" | "emerald";
  size?: "default" | "sm" | "lg" | "icon";
  iconOnly?: boolean;
}) {
  const [copied, setCopied] = useState(false);

  async function onCopy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      toast.success("Copied to clipboard");
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Could not copy");
    }
  }

  return (
    <Button type="button" variant={variant} size={iconOnly ? "icon" : size} onClick={onCopy} aria-label={label}>
      {copied ? <Check className="h-3.5 w-3.5 text-emerald" /> : <Copy className="h-3.5 w-3.5" />}
      {!iconOnly && <span>{copied ? "Copied" : label}</span>}
    </Button>
  );
}

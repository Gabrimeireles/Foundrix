import * as React from "react";
import { cn } from "@/lib/utils";

export interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  label?: string;
  tone?: "dark" | "light";
}

const TONE_CLASSES = {
  dark: "bg-[repeating-linear-gradient(45deg,theme(colors.graphite.600)_0_8px,theme(colors.graphite.700)_8px_16px)] text-graphite-200",
  light: "bg-[repeating-linear-gradient(45deg,#F0EEE9_0_10px,#E4E1DA_10px_20px)] text-surface-text-muted"
};

/** Motivo de marca (guidelines/brand-placeholder-motif) — substitui foto/cartoon/3D
 * ainda não carregada. Nunca uma caixa cinza genérica ou spinner. */
export function Skeleton({ className, label, tone = "dark", ...props }: SkeletonProps) {
  return (
    <div className={cn("flex items-center justify-center rounded-md font-mono text-[8.5px] font-semibold", TONE_CLASSES[tone], className)} {...props}>
      {label}
    </div>
  );
}

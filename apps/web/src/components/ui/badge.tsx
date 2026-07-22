import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva("inline-flex items-center font-bold text-label whitespace-nowrap px-2.5 py-1", {
  variants: {
    tone: {
      neutral: "bg-graphite-600 text-graphite-200",
      action: "bg-graphite-600 text-orange-400",
      success: "bg-success-500/15 text-success-500",
      warning: "bg-warning-500/15 text-warning-500",
      danger: "bg-danger-500/15 text-danger-500"
    },
    pill: { true: "rounded-full", false: "rounded-sm" }
  },
  defaultVariants: { tone: "neutral", pill: true }
});

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

export function Badge({ className, tone, pill, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ tone, pill }), className)} {...props} />;
}

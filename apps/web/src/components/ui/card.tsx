import * as React from "react";
import { cn } from "@/lib/utils";

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  surface?: "dark" | "light";
}

export const Card = React.forwardRef<HTMLDivElement, CardProps>(({ className, surface = "dark", ...props }, ref) => (
  <div
    ref={ref}
    className={cn(
      "rounded-lg border p-4",
      surface === "dark" ? "bg-graphite-700 border-graphite-600 text-white" : "bg-white border-surface-border text-surface-text",
      className
    )}
    {...props}
  />
));
Card.displayName = "Card";

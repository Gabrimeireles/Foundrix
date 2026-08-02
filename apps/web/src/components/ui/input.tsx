import * as React from "react";
import { cn } from "@/lib/utils";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  surface?: "dark" | "light";
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(({ className, label, surface = "dark", id, ...props }, ref) => {
  const inputId = id ?? React.useId();
  const input = (
    <input
      id={inputId}
      ref={ref}
      className={cn(
        "rounded border px-3.5 py-3 text-body-md outline-none",
        surface === "dark" ? "bg-graphite-700 border-graphite-500 text-white placeholder:text-graphite-400" : "bg-white border-surface-border text-surface-text",
        className
      )}
      {...props}
    />
  );
  if (!label) return input;
  return (
    <label htmlFor={inputId} className="flex flex-col gap-1.5">
      <span className={cn("text-label", surface === "dark" ? "text-graphite-200" : "text-surface-text-muted")}>{label}</span>
      {input}
    </label>
  );
});
Input.displayName = "Input";

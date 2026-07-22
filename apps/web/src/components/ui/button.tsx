import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 rounded-md font-bold whitespace-nowrap transition-colors disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        primary: "bg-orange-500 text-white shadow-cta hover:bg-orange-600",
        secondary: "border border-graphite-500 bg-transparent text-white hover:bg-graphite-700",
        ghost: "bg-transparent text-graphite-200 hover:bg-graphite-700",
        danger: "bg-danger-500 text-white hover:opacity-90"
      },
      size: {
        sm: "text-body-sm px-3.5 py-2",
        md: "text-body-md px-4.5 py-3",
        lg: "text-body-lg px-5 py-3.5"
      }
    },
    defaultVariants: { variant: "primary", size: "md" }
  }
);

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(({ className, variant, size, ...props }, ref) => (
  <button ref={ref} className={cn(buttonVariants({ variant, size }), className)} {...props} />
));
Button.displayName = "Button";

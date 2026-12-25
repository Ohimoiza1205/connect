import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-center font-semibold forced-colors:border tight:whitespace-normal transition-[background-color,transform] duration-100 ease-standard active:scale-[0.985] disabled:pointer-events-none disabled:opacity-45",
  {
    variants: {
      variant: {
        primary: "bg-accent text-on-accent hover:bg-accent-hover",
        secondary:
          "border border-border bg-raised text-text hover:border-border-strong hover:bg-surface",
        ghost: "text-text hover:bg-surface",
        danger: "bg-[#c8302a] text-white hover:bg-[#a8251f]",
      },
      size: {
        sm: "min-h-8 px-3.5 py-1 text-sm",
        md: "min-h-11 px-5 py-1.5",
        lg: "min-h-12 px-6 py-2",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export type ButtonProps = ComponentProps<"button"> & VariantProps<typeof buttonVariants>;

export function Button({ className, variant, size, type = "button", ...props }: ButtonProps) {
  return (
    <button type={type} className={cn(buttonVariants({ variant, size }), className)} {...props} />
  );
}

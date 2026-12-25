import {
  forwardRef,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
} from "react";
import { cn } from "@/lib/cn";

export const StepHeading = forwardRef<HTMLHeadingElement, { title: string; children?: ReactNode }>(
  function StepHeading({ title, children }, ref) {
    return (
      <div>
        <h1
          ref={ref}
          tabIndex={-1}
          className="text-[2rem] leading-[1.1] font-semibold tracking-tight outline-none lg:text-[2.5rem]"
        >
          {title}
        </h1>
        {children ? <p className="mt-2 text-text-2">{children}</p> : null}
      </div>
    );
  },
);

export function Field({
  label,
  htmlFor,
  hint,
  children,
}: {
  label: string;
  htmlFor?: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="block text-[0.9375rem] font-medium">
        {label}
      </label>
      {children}
      {hint ? <p className="text-sm text-muted">{hint}</p> : null}
    </div>
  );
}

const control =
  "h-12 w-full rounded-md border border-border-strong bg-raised px-3.5 text-base outline-none transition-colors focus:border-accent focus:ring-3 focus:ring-accent/20 aria-invalid:border-danger";

export const TextInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  function TextInput({ className, ...props }, ref) {
    return <input ref={ref} className={cn(control, className)} {...props} />;
  },
);

export function Select({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={cn(control, "select-arrow", className)} {...props} />;
}

export function FinePrint({ children }: { children: ReactNode }) {
  return <p className="text-sm text-muted">{children}</p>;
}

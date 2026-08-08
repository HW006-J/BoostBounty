import { forwardRef, type ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/cn";
import { Spinner } from "@/components/ui/Spinner";

export type ButtonVariant = "primary" | "success" | "danger" | "secondary" | "ghost";
export type ButtonSize = "lg" | "md" | "sm";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  fullWidth?: boolean;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    "bg-brand-600 text-white [--edge:var(--color-brand-700)] hover:bg-brand-600 disabled:bg-brand-300",
  success:
    "bg-success-600 text-white [--edge:var(--color-success-700)] disabled:bg-success-300",
  danger: "bg-danger-600 text-white [--edge:var(--color-danger-700)] disabled:bg-danger-300",
  secondary:
    "bg-surface-2 text-ink border border-border [--edge:var(--color-border)] disabled:text-ink-faint",
  ghost:
    "bg-transparent text-brand-700 shadow-none hover:bg-brand-50 disabled:text-ink-faint",
};

const sizeClasses: Record<ButtonSize, string> = {
  lg: "h-14 px-7 text-h3 font-extrabold rounded-lg gap-2.5",
  md: "h-12 px-5 text-body-lg font-extrabold rounded-lg gap-2",
  sm: "h-10 px-4 text-body font-bold rounded-md gap-1.5",
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "primary", size = "lg", loading, fullWidth, disabled, className, children, ...props },
  ref,
) {
  const isGhost = variant === "ghost";
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={cn(
        "inline-flex items-center justify-center select-none whitespace-nowrap",
        "transition-[transform,box-shadow,background-color] duration-100 ease-out",
        "active:translate-y-0.5 hover:-translate-y-px active:hover:translate-y-0.5",
        "disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-60",
        !isGhost && "shadow-[0_4px_0_0_var(--edge)] active:shadow-[0_1px_0_0_var(--edge)] hover:shadow-[0_5px_0_0_var(--edge)] disabled:shadow-none",
        variantClasses[variant],
        sizeClasses[size],
        fullWidth && "w-full",
        className,
      )}
      {...props}
    >
      {loading && <Spinner className="shrink-0" />}
      {children}
    </button>
  );
});

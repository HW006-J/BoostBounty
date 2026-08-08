import { cn } from "@/lib/cn";

export type RewardTone = "brand" | "success" | "info";

const toneClasses: Record<RewardTone, string> = {
  brand: "text-brand-700",
  success: "text-success-700",
  info: "text-info-700",
};

interface RewardDisplayProps {
  amount: string;
  label: string;
  tone?: RewardTone;
  size?: "lg" | "md";
  className?: string;
}

export function RewardDisplay({ amount, label, tone = "brand", size = "lg", className }: RewardDisplayProps) {
  return (
    <div className={cn("flex flex-col", className)}>
      <span
        className={cn(
          "font-black leading-none",
          size === "lg" ? "text-display" : "text-h1",
          toneClasses[tone],
        )}
      >
        {amount} <span className="text-h3 font-extrabold">MON</span>
      </span>
      <span className="mt-1.5 text-micro font-bold uppercase tracking-wide text-ink-muted">
        {label}
      </span>
    </div>
  );
}

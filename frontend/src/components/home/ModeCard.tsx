import Link from "next/link";
import { cn } from "@/lib/cn";

interface ModeCardProps {
  href: string;
  icon: string;
  title: string;
  description: string;
  tone: "info" | "brand" | "warning";
}

const toneClasses = {
  info: "border-info-200 hover:border-info-400 [--chip-bg:var(--color-info-100)] [--chip-fg:var(--color-info-700)]",
  brand:
    "border-brand-200 hover:border-brand-400 [--chip-bg:var(--color-brand-100)] [--chip-fg:var(--color-brand-700)]",
  warning:
    "border-warning-200 hover:border-warning-400 [--chip-bg:var(--color-warning-100)] [--chip-fg:var(--color-warning-700)]",
};

export function ModeCard({ href, icon, title, description, tone }: ModeCardProps) {
  return (
    <Link
      href={href}
      className={cn(
        "group flex flex-col rounded-2xl border-2 bg-surface p-7 shadow-card transition-all duration-150",
        "hover:-translate-y-1.5 hover:shadow-lg",
        toneClasses[tone],
      )}
    >
      <div
        className="flex h-14 w-14 items-center justify-center rounded-xl text-3xl"
        style={{ background: "var(--chip-bg)" }}
      >
        {icon}
      </div>
      <h3 className="mt-5 text-h2 font-extrabold text-ink">{title}</h3>
      <p className="mt-2 text-body text-ink-muted">{description}</p>
      <span
        className="mt-5 inline-flex items-center gap-1.5 text-body-lg font-extrabold transition-transform group-hover:translate-x-1"
        style={{ color: "var(--chip-fg)" }}
      >
        Explore <span aria-hidden="true">→</span>
      </span>
    </Link>
  );
}

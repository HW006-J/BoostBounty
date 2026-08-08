import { cn } from "@/lib/cn";

interface ProgressFlowProps {
  steps: string[];
  /** Index of the current/active step. -1 means the flow left the happy path. */
  activeIndex: number;
  interrupted?: { label: string } | null;
  className?: string;
}

export function ProgressFlow({ steps, activeIndex, interrupted, className }: ProgressFlowProps) {
  return (
    <div className={cn("flex items-start", className)}>
      {steps.map((step, i) => {
        const isDone = activeIndex >= 0 && i < activeIndex;
        const isActive = activeIndex >= 0 && i === activeIndex;
        const isLast = i === steps.length - 1;

        return (
          <div key={step} className={cn("flex flex-1 flex-col items-center", !isLast && "relative")}>
            <div className="flex w-full items-center">
              <div className="flex-1" />
              <StepDot done={isDone} active={isActive} />
              <div className="flex-1" />
            </div>
            {!isLast && (
              <div
                className={cn(
                  "absolute top-4 h-1 w-full -translate-y-1/2 rounded-full",
                  isDone ? "bg-success-500" : "bg-surface-2",
                )}
                style={{ left: "50%", width: "100%" }}
              />
            )}
            <span
              className={cn(
                "mt-2 text-center text-micro font-bold uppercase tracking-wide",
                isActive ? "text-brand-700" : isDone ? "text-success-700" : "text-ink-faint",
              )}
            >
              {step}
            </span>
          </div>
        );
      })}
      {interrupted && (
        <div className="ml-3 flex flex-col items-center">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-danger-100 text-danger-700">
            !
          </div>
          <span className="mt-2 text-center text-micro font-bold uppercase tracking-wide text-danger-700">
            {interrupted.label}
          </span>
        </div>
      )}
    </div>
  );
}

function StepDot({ done, active }: { done: boolean; active: boolean }) {
  if (done) {
    return (
      <div className="z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-success-500 text-white shadow-[0_2px_0_0_var(--color-success-700)]">
        <CheckIcon />
      </div>
    );
  }
  if (active) {
    return (
      <div className="z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-600 text-white shadow-[0_2px_0_0_var(--color-brand-700)]">
        <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-white" />
      </div>
    );
  }
  return (
    <div className="z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface-2 text-ink-faint">
      <span className="h-2.5 w-2.5 rounded-full bg-current opacity-40" />
    </div>
  );
}

function CheckIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" className="h-4 w-4" aria-hidden="true">
      <path
        d="M5 10.5 8.5 14 15 6.5"
        stroke="currentColor"
        strokeWidth={2.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

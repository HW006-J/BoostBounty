const STEPS = [
  { icon: "📝", label: "Post", desc: "Requester creates a task or challenge" },
  { icon: "🔒", label: "Lock", desc: "Reward & deposit escrowed onchain" },
  { icon: "🎮", label: "Complete", desc: "Worker plays, wins, or finishes the task" },
  { icon: "✅", label: "Verify", desc: "Evidence confirmed by the other side" },
  { icon: "🏆", label: "Get paid", desc: "Payout released instantly" },
];

export function EscrowFlow() {
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-5 sm:gap-3">
      {STEPS.map((step, i) => (
        <div key={step.label} className="relative flex flex-col items-center text-center">
          {i < STEPS.length - 1 && (
            <span
              className="absolute left-[calc(50%+2.25rem)] top-8 hidden h-0.5 w-[calc(100%-4.5rem)] bg-brand-200 sm:block"
              aria-hidden="true"
            />
          )}
          <div className="relative z-10 flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-brand-200 bg-brand-50 text-3xl shadow-[0_3px_0_0_var(--color-brand-200)]">
            {step.icon}
          </div>
          <p className="mt-3 text-body-lg font-extrabold text-ink">{step.label}</p>
          <p className="mt-1 text-caption text-ink-muted">{step.desc}</p>
        </div>
      ))}
    </div>
  );
}

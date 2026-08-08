import { NewRequestForm } from "@/components/requests/NewRequestForm";

export default function NewRequestPage() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
      <h1 className="text-display font-black text-ink">Post a bounty</h1>
      <p className="mt-2 text-body-lg text-ink-muted">
        Escrow a reward for someone to complete a gaming task for you.
      </p>
      <div className="mt-8">
        <NewRequestForm />
      </div>
    </div>
  );
}

import { NewBetForm } from "@/components/bets/NewBetForm";

export default function NewBetPage() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
      <h1 className="text-display font-black text-ink">Create a bet</h1>
      <p className="mt-2 text-body-lg text-ink-muted">
        Challenge a friend and put MON behind it. Winner takes the pot.
      </p>
      <div className="mt-8">
        <NewBetForm />
      </div>
    </div>
  );
}

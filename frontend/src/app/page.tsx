import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { ModeCard } from "@/components/home/ModeCard";
import { EscrowFlow } from "@/components/home/EscrowFlow";
import { Card } from "@/components/ui/Card";

export default function HomePage() {
  return (
    <div className="mx-auto max-w-6xl px-4 pb-24 sm:px-6">
      <section className="flex flex-col items-center px-2 pb-16 pt-16 text-center sm:pt-24">
        <span className="rounded-pill bg-brand-100 px-4 py-1.5 text-micro font-extrabold uppercase tracking-wide text-brand-700">
          Live on Monad Testnet
        </span>
        <h1 className="mt-6 max-w-3xl text-hero font-black tracking-tight text-ink">
          Boost<span className="text-brand-600">Bounty</span>
        </h1>
        <p className="mt-4 max-w-xl text-h3 font-extrabold text-brand-700">
          Get paid to level up someone else&apos;s game.
        </p>
        <p className="mt-4 max-w-xl text-body-lg text-ink-muted">
          Post paid gaming tasks, put MON behind a challenge with a friend, or jump into
          an instant arcade match — every stake and payout is escrowed onchain, no IOUs.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link href="/requests">
            <Button size="lg">Explore bounties</Button>
          </Link>
          <Link href="/requests/new">
            <Button size="lg" variant="secondary">
              Post a bounty
            </Button>
          </Link>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-5 sm:grid-cols-3">
        <ModeCard
          href="/requests"
          icon="🎮"
          title="Gaming Requests"
          description="Get paid to complete someone else's gaming objective."
          tone="info"
        />
        <ModeCard
          href="/bets"
          icon="⚔️"
          title="Friend Bets"
          description="Put MON behind a challenge with a friend."
          tone="brand"
        />
        <ModeCard
          href="/arcade"
          icon="🕹️"
          title="Arcade"
          description="Challenge someone right now."
          tone="warning"
        />
      </section>

      <section className="mt-20">
        <Card className="p-8 sm:p-10">
          <div className="text-center">
            <h2 className="text-h1 font-extrabold text-ink">How the escrow works</h2>
            <p className="mt-2 text-body-lg text-ink-muted">
              Every request, bet, and match follows the same trustless flow.
            </p>
          </div>
          <div className="mt-10">
            <EscrowFlow />
          </div>
        </Card>
      </section>
    </div>
  );
}

import { RequestCard } from "@/components/requests/RequestCard";
import { BetCard } from "@/components/bets/BetCard";
import { RpsCard } from "@/components/arcade/RpsCard";
import type { ActivityItem } from "@/hooks/useMyActivity";

export function ActivityCard({ item }: { item: ActivityItem }) {
  switch (item.kind) {
    case "request":
      return <RequestCard request={item.data} />;
    case "bet":
      return <BetCard bet={item.data} />;
    case "rps":
      return <RpsCard game={item.data} />;
  }
}

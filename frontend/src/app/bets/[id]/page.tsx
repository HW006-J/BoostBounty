import { BetDetail } from "@/components/bets/BetDetail";

export default async function BetDetailPage(props: PageProps<"/bets/[id]">) {
  const { id } = await props.params;
  return <BetDetail id={Number(id)} />;
}

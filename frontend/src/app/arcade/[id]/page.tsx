import { RpsMatch } from "@/components/arcade/RpsMatch";

export default async function ArcadeMatchPage(props: PageProps<"/arcade/[id]">) {
  const { id } = await props.params;
  return <RpsMatch id={Number(id)} />;
}

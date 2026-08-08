import { RequestDetail } from "@/components/requests/RequestDetail";

export default async function RequestDetailPage(props: PageProps<"/requests/[id]">) {
  const { id } = await props.params;
  return <RequestDetail id={Number(id)} />;
}

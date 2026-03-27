import TeamProfileClient from "@/components/team/TeamProfileClient"

export default async function TeamProfilePage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  return <TeamProfileClient slug={slug} />
}

import { redirect } from "next/navigation"

export default async function ArenaBattleRedirect({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  redirect(`/battle/${encodeURIComponent(id)}`)
}

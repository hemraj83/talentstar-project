import { redirect } from "next/navigation"
import ProfileClient from "@/components/profile/ProfileClient"
import PageContainer from "@/components/layout/PageContainer"
import { creators } from "@/data/videos"

export default async function ProfilePage({
  params,
}: {
  params: Promise<{ handle: string }>
}) {
  const { handle } = await params
  const h = typeof handle === "string" ? handle.trim() : ""
  const seed = creators.find((c) => c.handle.toLowerCase() === h.toLowerCase())
  if (seed) redirect(`/creator/${seed.id}`)

  return (
    <PageContainer className="py-6">
      <ProfileClient username={handle} />
    </PageContainer>
  )
}


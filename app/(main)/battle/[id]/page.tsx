import BattleLive from "@/components/battle/BattleLive"

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return {
    title: `Live Battle — ${id.slice(0, 10)}…`,
    description: "Live battle — scores, chat, and support.",
  }
}

export default async function BattleLivePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
      <BattleLive battleId={id} />
    </div>
  )
}

import BattleResult from "@/components/battle/BattleResult"

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return {
    title: `Battle results — ${id.slice(0, 10)}…`,
    description: "Battle outcome, stats, and rematch.",
  }
}

export default async function BattleResultPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <BattleResult battleId={id} />
    </div>
  )
}

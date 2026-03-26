import BattleLobby from "@/components/battle/BattleLobby"

export const metadata = {
  title: "Battle Arena — TalentStar",
  description: "Quick, Pro, and Tournament battles. Live duels and audience support.",
}

/** Canonical `/battles` hub (same experience as `/battle`). */
export default function BattlesPage() {
  return (
    <div className="battle-page mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <BattleLobby />
    </div>
  )
}

import type { Metadata } from "next"
import ComingSoonContent from "@/components/coming-soon/ComingSoonContent"

export const metadata: Metadata = {
  title: "Coming Soon — TalentStar",
  description:
    "Upcoming Competitions & Challenges: battles, weekly challenges, leaderboards, and rewards for creators.",
}

export default function ComingSoonPage() {
  return <ComingSoonContent />
}

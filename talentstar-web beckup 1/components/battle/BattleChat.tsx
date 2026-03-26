"use client"

import { useEffect, useRef, useState } from "react"
import { createClientId } from "@/lib/clientId"
import { randomFloat01, randomIntBelow } from "@/lib/webCryptoRandom"
import { safeScrollIntoView } from "@/lib/uxSafe"

type Msg = { id: string; user: string; text: string; highlight?: boolean; ts: number }

const SEED: Msg[] = [
  { id: "1", user: "fan_alex", text: "🔥🔥🔥 this is insane", highlight: true, ts: 0 },
  { id: "2", user: "supporter_mia", text: "Team left all day", ts: 1 },
  { id: "3", user: "vip_ghost", text: "Boost worth it 👀", highlight: true, ts: 2 },
]

export default function BattleChat({ battleId }: { battleId: string }) {
  const [messages, setMessages] = useState<Msg[]>(SEED)
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    safeScrollIntoView(bottomRef.current, { behavior: "smooth", block: "end" }, { maxRetries: 2, delayMs: 48 })
  }, [messages])

  useEffect(() => {
    const phrases = [
      "LET'S GOOO",
      "vote vote vote",
      "that note 😭",
      "crowd is LOUD tonight",
      "highlight moment ✨",
    ]
    const id = window.setInterval(() => {
      setMessages((prev) => {
        const next: Msg = {
          id: createClientId("s"),
          user: `viewer_${100 + randomIntBelow(900)}`,
          text: phrases[randomIntBelow(phrases.length)]!,
          highlight: randomFloat01() > 0.65,
          ts: Date.now(),
        }
        return [...prev.slice(-40), next]
      })
    }, 5200)
    return () => window.clearInterval(id)
  }, [battleId])

  return (
    <div className="flex h-full min-h-[280px] flex-col rounded-2xl border border-white/10 bg-black/60 backdrop-blur-xl">
      <div className="border-b border-white/10 px-4 py-2.5">
        <div className="text-[10px] font-bold uppercase tracking-wider text-red-400/90">Live chat</div>
        <div className="text-[11px] text-white/40">Highlights from supporters</div>
      </div>
      <div className="flex-1 space-y-2 overflow-y-auto px-3 py-2 text-sm ts-scrollbar">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`rounded-lg px-2 py-1.5 ${
              m.highlight
                ? "border border-amber-500/35 bg-gradient-to-r from-amber-950/50 to-transparent text-amber-50"
                : "text-white/75"
            }`}
          >
            <span className="font-semibold text-amber-200/90">{m.user}</span>
            <span className="text-white/40"> · </span>
            <span>{m.text}</span>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>
      <div className="border-t border-white/10 p-2 text-center text-[10px] text-white/35">
        Chat is simulated for demo · Real chat wiring later
      </div>
    </div>
  )
}

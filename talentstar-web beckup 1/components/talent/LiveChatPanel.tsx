"use client"

import { useMemo, useState } from "react"
import { FaPaperPlane } from "react-icons/fa"
import { createClientId } from "@/lib/clientId"

type Message = {
  id: string
  handle: string
  text: string
}

export default function LiveChatPanel() {
  const [draft, setDraft] = useState("")
  const [messages, setMessages] = useState<Message[]>([
    { id: "m1", handle: "soundscout", text: "This is already legendary." },
    { id: "m2", handle: "neonpulse", text: "Tip incoming!" },
    { id: "m3", handle: "rhythmfox", text: "Can you do a request next?" },
  ])

  const last = useMemo(() => messages.slice(-30), [messages])

  function send() {
    const text = draft.trim()
    if (!text) return
    setMessages((prev) => [
      ...prev,
      { id: createClientId("local"), handle: "you", text },
    ])
    setDraft("")
  }

  return (
    <div className="ts-card flex h-[520px] flex-col rounded-3xl p-4">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-sm font-semibold text-white">Live chat</div>
          <div className="text-xs text-[var(--ts-text-2)]">
            Real-time (demo)
          </div>
        </div>
        <button className="rounded-xl bg-[var(--ts-accent-2)]/15 px-3 py-2 text-xs font-semibold text-white ring-1 ring-[var(--ts-accent-2)]/25">
          Tip
        </button>
      </div>

      <div className="mt-3 flex-1 space-y-2 overflow-auto pr-1 ts-scrollbar">
        {last.map((m) => (
          <div
            key={m.id}
            className="rounded-2xl border border-white/5 bg-white/[0.03] px-3 py-2"
          >
            <div className="text-xs font-semibold text-white/80">@{m.handle}</div>
            <div className="text-sm text-white/90">{m.text}</div>
          </div>
        ))}
      </div>

      <div className="mt-3 flex items-center gap-2 rounded-2xl border border-white/5 bg-white/[0.03] p-2">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") send()
          }}
          placeholder="Say something nice…"
          className="w-full bg-transparent px-2 py-2 text-sm text-white placeholder:text-white/35 focus:outline-none"
        />
        <button
          onClick={send}
          className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--ts-accent-2)] text-white shadow-[0_14px_34px_rgba(255,59,92,0.22)] transition hover:translate-y-[-1px] ts-focus-ring"
          aria-label="Send"
        >
          <FaPaperPlane className="text-[13px]" />
        </button>
      </div>
    </div>
  )
}


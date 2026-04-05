"use client"

import { useMemo, useState } from "react"

const CATEGORIES = [
  "Dance & movement",
  "Music & audio",
  "Comedy & skits",
  "Sports & fitness",
  "Tech & tutorials",
  "Lifestyle & vlog",
  "Visual art & design",
] as const

const ACTIONS = [
  "Record a 15s AI-assisted clip in this lane and publish from AI Creator Studio.",
  "Skim the AI leaderboard, pick a format you like, and add your own twist.",
  "Set a weekly goal: one AI post + one reply to a creator in your category.",
] as const

function demoMatchScore(skills: string, interest: string, goal: string): number {
  const raw = `${skills.trim()}|${interest.trim()}|${goal.trim()}`
  if (!raw.replace(/\|/g, "").length) return 0
  let h = 0
  for (let i = 0; i < raw.length; i++) h = (h * 31 + raw.charCodeAt(i)) >>> 0
  const base = 48 + (h % 42)
  const depth = Math.min(14, Math.floor(raw.length / 12))
  return Math.min(97, base + depth)
}

const FIELD_CLASS =
  "mt-1 w-full rounded-[var(--ts-radius-md)] border border-[var(--ts-border-card)] bg-[var(--ts-surface-muted)] px-3 py-2 text-sm text-[var(--ts-text)] placeholder:text-[var(--ts-text-2)] focus:border-[var(--ts-accent)]/40 focus:outline-none ts-focus-ring"

/**
 * Lightweight, client-only “match” demo — no API. Uses `ts-card` + design tokens.
 */
export default function AiTalentMatchSection() {
  const [skills, setSkills] = useState("")
  const [interest, setInterest] = useState("")
  const [goal, setGoal] = useState("")
  const [showResult, setShowResult] = useState(false)

  const result = useMemo(() => {
    if (!showResult) return null
    const score = demoMatchScore(skills, interest, goal)
    const raw = skills + interest + goal
    const seed = raw.length + score
    return {
      score,
      category: CATEGORIES[seed % CATEGORIES.length]!,
      action: ACTIONS[seed % ACTIONS.length]!,
    }
  }, [showResult, skills, interest, goal])

  function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    setShowResult(true)
  }

  return (
    <section
      className="ts-card rounded-[var(--ts-radius)] border border-violet-400/25 p-5 sm:p-6"
      aria-labelledby="ai-talent-match-heading"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="ts-label-overline text-violet-300/90">Discovery</p>
          <h2 id="ai-talent-match-heading" className="mt-1 text-lg font-bold text-white sm:text-xl">
            AI talent match
          </h2>
          <p className="mt-1 max-w-[56ch] text-sm text-[var(--ts-text-2)]">
            Drop in your skills and intent — we suggest a lane and next step (demo only, runs in your
            browser).
          </p>
        </div>
      </div>

      <form onSubmit={onSubmit} className="mt-5 grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-medium text-[var(--ts-text)] sm:col-span-1">
          Core skills
          <input
            className={FIELD_CLASS}
            name="skills"
            value={skills}
            onChange={(e) => setSkills(e.target.value)}
            placeholder="e.g. motion design, vocals, editing"
            autoComplete="off"
          />
        </label>
        <label className="block text-sm font-medium text-[var(--ts-text)] sm:col-span-1">
          Interests
          <input
            className={FIELD_CLASS}
            name="interest"
            value={interest}
            onChange={(e) => setInterest(e.target.value)}
            placeholder="e.g. short-form, collabs, tutorials"
            autoComplete="off"
          />
        </label>
        <label className="block text-sm font-medium text-[var(--ts-text)] sm:col-span-2">
          Goal
          <textarea
            className={`${FIELD_CLASS} min-h-[88px] resize-y`}
            name="goal"
            value={goal}
            onChange={(e) => setGoal(e.target.value)}
            placeholder="What do you want to achieve in the next few weeks?"
            rows={3}
          />
        </label>
        <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
          <button
            type="submit"
            className="rounded-xl bg-violet-600/90 px-4 py-2 text-sm font-semibold text-white ring-1 ring-violet-400/40 transition hover:bg-violet-500 ts-focus-ring"
          >
            Get match
          </button>
          {showResult ? (
            <button
              type="button"
              className="rounded-xl border border-[var(--ts-border-card)] bg-[var(--ts-surface-muted)] px-4 py-2 text-sm font-semibold text-[var(--ts-text-2)] transition hover:bg-[var(--ts-surface-hover)] ts-focus-ring"
              onClick={() => setShowResult(false)}
            >
              Clear
            </button>
          ) : null}
        </div>
      </form>

      {result && result.score > 0 ? (
        <div className="mt-6 ts-card rounded-[var(--ts-radius-md)] border border-[var(--ts-border-card)] p-4 sm:p-5">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <h3 className="text-sm font-bold text-white">Your match snapshot</h3>
            <span className="text-xs font-semibold tabular-nums text-violet-200/90">
              {result.score}% fit
            </span>
          </div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-black/30 ring-1 ring-white/10">
            <div
              className="h-full rounded-full ts-progress-gradient transition-[width] duration-500 ease-out"
              style={{ width: `${result.score}%` }}
            />
          </div>
          <dl className="mt-4 space-y-3 text-sm">
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-[var(--ts-text-2)]">
                Suggested category
              </dt>
              <dd className="mt-0.5 font-medium text-white">{result.category}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-[var(--ts-text-2)]">
                Suggested action
              </dt>
              <dd className="mt-0.5 text-[var(--ts-text-2)]">{result.action}</dd>
            </div>
          </dl>
        </div>
      ) : showResult ? (
        <p className="mt-4 text-sm text-[var(--ts-text-2)]">Add a bit more detail and try again.</p>
      ) : null}
    </section>
  )
}

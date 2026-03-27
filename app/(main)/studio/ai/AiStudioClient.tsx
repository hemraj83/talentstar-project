"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import VideoLink from "@/components/routing/VideoLink"
import type { TalentCategory } from "@/lib/types"
import { categoryDisplayLabel } from "@/lib/categoryLabels"
import { CREATOR_TALENT_TYPE_OPTIONS } from "@/lib/parseCategory"
import { creators } from "@/data/videos"
import { AI_MIN_DESCRIPTION_LEN, hasAiDisclosureInText } from "@/lib/aiContentSafety"
import { FaCheckCircle, FaCloudUploadAlt, FaMagic, FaShieldAlt, FaTrophy } from "react-icons/fa"

const UPLOAD_CREATOR_OPTIONS = creators.filter((c) => c.id !== "upload")

const categories: TalentCategory[] = [
  ...CREATOR_TALENT_TYPE_OPTIONS,
  "inspiring",
  "limitless",
]

type TabId =
  | "video"
  | "voice"
  | "avatar"
  | "comedy"
  | "battle"
  | "auto"

const TABS: { id: TabId; label: string; jobType: string; blurb: string }[] = [
  {
    id: "video",
    label: "AI video generation",
    jobType: "video_generation",
    blurb: "Text / storyboard → synthetic video renders (pipeline stub).",
  },
  {
    id: "voice",
    label: "AI voice cloning",
    jobType: "voice_clone",
    blurb: "Clone timbre & prosody for narration or lip-sync (pipeline stub).",
  },
  {
    id: "avatar",
    label: "AI avatar performance",
    jobType: "avatar_performance",
    blurb: "Drive a digital avatar with motion & expression (pipeline stub).",
  },
  {
    id: "comedy",
    label: "AI comedy generator",
    jobType: "comedy_generator",
    blurb: "Punch-up, timing, and alternate takes for comedic sets (pipeline stub).",
  },
  {
    id: "battle",
    label: "AI live battle",
    jobType: "live_battle",
    blurb: "Ranked AI-vs-AI or hybrid performance rooms (pipeline stub).",
  },
  {
    id: "auto",
    label: "Auto performance engine",
    jobType: "auto_performance",
    blurb: "Auto-edit, beat-sync, and scene cuts from raw takes (pipeline stub).",
  },
]

export default function AiStudioClient() {
  const [tab, setTab] = useState<TabId>("video")
  const [jobMsg, setJobMsg] = useState<string | null>(null)
  const [jobBusy, setJobBusy] = useState(false)

  const active = TABS.find((t) => t.id === tab) ?? TABS[0]

  const runStubJob = async () => {
    setJobBusy(true)
    setJobMsg(null)
    try {
      const res = await fetch("/api/ai/studio/job", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: active.jobType,
          creatorId: creatorId,
          payload: { note: "dev stub — wire to your inference stack" },
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setJobMsg(data.error ?? "Job queue failed.")
        return
      }
      setJobMsg(`Queued: ${data.jobId}`)
    } catch {
      setJobMsg("Network error.")
    } finally {
      setJobBusy(false)
    }
  }

  const [file, setFile] = useState<File | null>(null)
  const [title, setTitle] = useState("")
  const [description, setDescription] = useState("")
  const [category, setCategory] = useState<TalentCategory>("singing")
  const [secondaryTags, setSecondaryTags] = useState("")
  const [thumb, setThumb] = useState<File | null>(null)
  const [durationSeconds, setDurationSeconds] = useState<number | null>(null)
  const [generatingThumb, setGeneratingThumb] = useState(false)
  const userProvidedThumbRef = useRef(false)
  const [status, setStatus] = useState<"idle" | "uploading" | "success" | "error">("idle")
  const [errorMessage, setErrorMessage] = useState("")
  const [uploadedId, setUploadedId] = useState<string | null>(null)
  const [creatorId, setCreatorId] = useState(UPLOAD_CREATOR_OPTIONS[0]?.id ?? "c1")
  const [disclosureAck, setDisclosureAck] = useState(false)

  const canPublish = useMemo(() => {
    const desc = description.trim()
    const tit = title.trim()
    const disclosureOk =
      disclosureAck &&
      desc.length >= AI_MIN_DESCRIPTION_LEN &&
      hasAiDisclosureInText(tit, desc)
    return (
      Boolean(file && tit && desc && disclosureOk) &&
      status !== "uploading"
    )
  }, [file, title, description, disclosureAck, status])

  useEffect(() => {
    if (!file) return

    let cancelled = false
    userProvidedThumbRef.current = false
    setThumb(null)
    setDurationSeconds(null)

    const url = URL.createObjectURL(file)
    const videoEl = document.createElement("video")
    videoEl.src = url
    videoEl.muted = true
    videoEl.playsInline = true

    const onLoaded = async () => {
      try {
        if (cancelled) return
        const d = Number.isFinite(videoEl.duration) ? videoEl.duration : 0
        setDurationSeconds(d)
        if (!userProvidedThumbRef.current) {
          setGeneratingThumb(true)
          const seconds = d > 1 ? Math.min(0.2, d * 0.1) : 0
          const thumbFile = await generateThumbnailFromVideo(videoEl, url, seconds)
          if (!cancelled && thumbFile) setThumb(thumbFile)
        }
      } catch {
        // ignore
      } finally {
        if (!cancelled) setGeneratingThumb(false)
      }
    }

    videoEl.addEventListener("loadedmetadata", onLoaded)

    return () => {
      cancelled = true
      videoEl.removeEventListener("loadedmetadata", onLoaded)
      URL.revokeObjectURL(url)
    }
  }, [file])

  return (
    <div className="space-y-8">
      <div className="rounded-[var(--ts-radius)] border border-violet-500/20 bg-gradient-to-br from-violet-950/40 to-black/40 p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-violet-500/15 px-3 py-1 text-xs font-semibold text-violet-200 ring-1 ring-violet-400/30">
              <FaMagic className="text-violet-300" />
              AI Creator Studio
            </div>
            <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
              AI-powered creator pipeline
            </h1>
            <p className="mt-2 max-w-[75ch] text-sm text-[var(--ts-text-2)]">
              Everything published here is stored separately from real camera uploads and labeled{" "}
              <span className="font-semibold text-white">AI Generated</span> on the feed. You cannot
              change origin after publish.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/leaderboard/ai"
              className="inline-flex items-center gap-2 rounded-2xl border border-amber-500/30 bg-amber-950/30 px-4 py-2 text-sm font-semibold text-amber-100 transition hover:bg-amber-950/50 ts-focus-ring"
            >
              <FaTrophy className="text-amber-300" />
              AI leaderboard
            </Link>
            <Link
              href="/upload"
              className="rounded-2xl border border-white/15 bg-white/5 px-4 py-2 text-sm font-semibold text-white transition hover:bg-white/10 ts-focus-ring"
            >
              Upload settings
            </Link>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-2 border-b border-white/10 pb-3">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={[
                "rounded-xl px-3 py-2 text-xs font-semibold transition ts-focus-ring sm:text-sm",
                tab === t.id
                  ? "bg-violet-500/25 text-white ring-1 ring-violet-400/40"
                  : "text-white/65 hover:bg-white/5 hover:text-white",
              ].join(" ")}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="mt-5 grid gap-4 lg:grid-cols-[1fr_280px]">
          <div className="rounded-2xl border border-white/10 bg-black/25 p-5">
            <h2 className="text-sm font-bold text-white">{active.label}</h2>
            <p className="mt-2 text-sm text-[var(--ts-text-2)]">{active.blurb}</p>
            <p className="mt-3 text-xs text-white/50">
              Jobs enqueue to <code className="text-violet-200/90">data/ai-processing-queue.json</code>{" "}
              (dev). Swap this layer for your GPU workers.
            </p>
            <button
              type="button"
              disabled={jobBusy}
              onClick={runStubJob}
              className="mt-4 rounded-2xl bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-violet-900/40 transition hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-50 ts-focus-ring"
            >
              {jobBusy ? "Queueing…" : "Run pipeline (stub)"}
            </button>
            {jobMsg ? (
              <p className="mt-3 text-xs font-medium text-violet-200">{jobMsg}</p>
            ) : null}
          </div>
          <div className="rounded-2xl border border-dashed border-violet-400/25 bg-violet-950/20 p-4 text-xs text-violet-100/80">
            <div className="font-semibold text-violet-100">Separate processing</div>
            <ul className="mt-2 list-inside list-disc space-y-1 text-[11px] leading-relaxed">
              <li>AI assets: <code>public/uploads/ai/</code></li>
              <li>Metadata: <code>data/ai-uploads.json</code></li>
              <li>Queue: <code>data/ai-processing-queue.json</code></li>
            </ul>
          </div>
        </div>
      </div>

      <div>
        <h2 className="text-lg font-bold text-white">Publish AI output to feed</h2>
        <p className="mt-1 text-sm text-[var(--ts-text-2)]">
          Export from your tools, then upload the rendered file. The feed always shows the{" "}
          <span className="font-semibold text-white">AI Generated</span> label. Safety checks block
          misleading &quot;real footage&quot; claims, deepfake misuse language, and undisclosed AI work.
        </p>
      </div>

      <div className="rounded-[var(--ts-radius)] border border-violet-500/30 bg-violet-950/25 p-4">
        <div className="flex items-start gap-3">
          <FaShieldAlt className="mt-0.5 h-5 w-5 shrink-0 text-violet-300" aria-hidden />
          <div className="min-w-0 text-sm text-violet-100/90">
            <div className="font-bold text-white">Required for publish</div>
            <ul className="mt-2 list-inside list-disc space-y-1 text-xs text-violet-100/85">
              <li>
                Description ≥ {AI_MIN_DESCRIPTION_LEN} chars and must say the work is{" "}
                <span className="font-semibold">AI-generated</span>, synthetic, or similar (matches
                server rules).
              </li>
              <li>No language that implies unedited real or non-AI footage.</li>
              <li>No impersonation / non-consensual synthetic framing.</li>
            </ul>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_420px]">
        <div className="space-y-4">
          <div className="rounded-[var(--ts-radius)] border border-dashed border-violet-400/30 bg-white/[0.02] p-6 transition hover:border-violet-400/50">
            <div className="flex flex-col items-center gap-3 text-center">
              <div className="grid h-14 w-14 place-items-center rounded-[var(--ts-radius)] bg-violet-500/20 ring-1 ring-violet-400/30">
                <FaCloudUploadAlt className="text-xl text-violet-100" />
              </div>
              <div className="text-sm font-semibold text-white">Drop AI-rendered video</div>
              <label className="mt-2 inline-flex cursor-pointer items-center rounded-xl bg-violet-500/15 px-4 py-2 text-sm font-semibold text-white ring-1 ring-violet-400/30 transition hover:bg-violet-500/25 ts-focus-ring">
                Select file
                <input
                  type="file"
                  accept="video/mp4,video/*"
                  className="hidden"
                  onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                />
              </label>
              {file ? (
                <div className="mt-3 w-full rounded-2xl border border-white/5 bg-black/30 px-4 py-3 text-left text-xs text-white/80">
                  <div className="font-semibold text-white">Selected</div>
                  <div className="mt-1 truncate">{file.name}</div>
                </div>
              ) : null}
            </div>
          </div>

          <div className="ts-card rounded-[var(--ts-radius)] p-5">
            <div className="grid grid-cols-1 gap-3">
              <Field label="Post as creator">
                <select
                  value={creatorId}
                  onChange={(e) => setCreatorId(e.target.value)}
                  className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-white focus:outline-none focus:ring-2 focus:ring-violet-500/50"
                >
                  {UPLOAD_CREATOR_OPTIONS.map((c) => (
                    <option key={c.id} value={c.id}>
                      @{c.handle} — {c.displayName}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Title">
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-white placeholder:text-white/35 focus:outline-none focus:ring-2 focus:ring-violet-500/50"
                  placeholder="e.g., Synth dance — neon pass"
                />
              </Field>
              <Field label="Description (must disclose AI)">
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="min-h-[120px] w-full resize-none rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-white placeholder:text-white/35 focus:outline-none focus:ring-2 focus:ring-violet-500/50"
                  placeholder={`e.g. AI-generated dance clip using … (${AI_MIN_DESCRIPTION_LEN}+ characters)`}
                />
                <p className="mt-1.5 text-[11px] text-white/45">
                  Include wording like &quot;AI-generated&quot; or &quot;generated with AI&quot; in the title or
                  description.
                </p>
              </Field>
              <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-violet-500/25 bg-black/25 px-4 py-3">
                <input
                  type="checkbox"
                  checked={disclosureAck}
                  onChange={(e) => setDisclosureAck(e.target.checked)}
                  className="mt-1 h-4 w-4 rounded border-white/20 bg-black/40 text-violet-600 focus:ring-violet-500"
                />
                <span className="text-xs leading-relaxed text-white/85">
                  I confirm this content is synthetic / AI-produced, will display the{" "}
                  <span className="font-semibold text-white">AI Generated</span> label, and my text
                  above discloses that fact honestly (no misleading &quot;real&quot; claims).
                </span>
              </label>
              <Field label="Category">
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as TalentCategory)}
                  className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-white focus:outline-none focus:ring-2 focus:ring-violet-500/50"
                >
                  {categories.map((c) => (
                    <option key={c} value={c}>
                      {categoryDisplayLabel(c)}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Secondary tags (optional)">
                <input
                  value={secondaryTags}
                  onChange={(e) => setSecondaryTags(e.target.value)}
                  className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-white placeholder:text-white/35 focus:outline-none focus:ring-2 focus:ring-violet-500/50"
                  placeholder="Comma-separated skills"
                />
              </Field>
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <div className="ts-card rounded-[var(--ts-radius)] p-5">
            <div className="text-sm font-semibold text-white">Thumbnail</div>
            <label className="mt-4 inline-flex cursor-pointer items-center rounded-xl bg-white/5 px-4 py-2 text-sm font-semibold text-white ring-1 ring-white/10 transition hover:bg-white/7 ts-focus-ring">
              Select thumbnail
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  userProvidedThumbRef.current = true
                  setThumb(e.target.files?.[0] ?? null)
                }}
              />
            </label>
            {generatingThumb && !thumb ? (
              <div className="mt-3 text-xs text-white/60">Generating thumbnail…</div>
            ) : null}
          </div>

          <div className="ts-card rounded-[var(--ts-radius)] p-5">
            <div className="text-sm font-semibold text-white">Publish as AI Generated</div>
            <p className="mt-2 text-xs text-[var(--ts-text-2)]">
              Uses <code className="text-violet-200/90">/api/ai/upload</code> and separate storage.
            </p>
            {status === "success" && uploadedId && (
              <div className="mt-4 flex flex-col gap-2 rounded-2xl border border-violet-500/20 bg-violet-950/30 p-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-violet-200">
                  <FaCheckCircle /> Published
                </div>
                <VideoLink
                  href={`/video/${uploadedId}`}
                  videoId={uploadedId}
                  className="text-sm font-medium text-violet-300 hover:underline"
                >
                  View with AI label →
                </VideoLink>
              </div>
            )}
            {status === "error" && (
              <div className="mt-4 rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
                {errorMessage}
              </div>
            )}
            <button
              disabled={!canPublish}
              onClick={async () => {
                if (!file || !title.trim()) return
                setStatus("uploading")
                setErrorMessage("")
                const form = new FormData()
                form.set("video", file)
                form.set("title", title.trim())
                form.set("description", description.trim())
                if (thumb) form.set("thumbnail", thumb)
                form.set("category", category)
                if (secondaryTags.trim()) form.set("secondaryTags", secondaryTags.trim())
                form.set("durationSeconds", String(durationSeconds ?? 0))
                form.set("creatorId", creatorId)
                form.set("aiDisclosureAccepted", "true")
                try {
                  const res = await fetch("/api/ai/upload", { method: "POST", body: form })
                  const data = await res.json().catch(() => ({}))
                  if (!res.ok) {
                    setStatus("error")
                    setErrorMessage(data.error ?? "Publish failed.")
                    return
                  }
                  setStatus("success")
                  setUploadedId(data.id ?? null)
                } catch {
                  setStatus("error")
                  setErrorMessage("Publish failed. Please try again.")
                }
              }}
              className={[
                "mt-4 w-full rounded-2xl px-4 py-3 text-sm font-semibold text-white shadow-[0_14px_34px_rgba(124,58,237,0.25)] transition ts-focus-ring",
                canPublish
                  ? "bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:translate-y-[-1px]"
                  : "cursor-not-allowed bg-white/10 text-white/40",
              ].join(" ")}
            >
              {status === "uploading" ? "Publishing…" : "Publish (AI Generated)"}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

async function generateThumbnailFromVideo(
  videoEl: HTMLVideoElement,
  objectUrl: string,
  seconds: number,
): Promise<File | null> {
  const target = Math.max(0, seconds)
  try {
    const seeked = new Promise<void>((resolve, reject) => {
      const onSeeked = () => {
        cleanup()
        resolve()
      }
      const onErr = () => {
        cleanup()
        reject(new Error("seek failed"))
      }
      const cleanup = () => {
        videoEl.removeEventListener("seeked", onSeeked)
        videoEl.removeEventListener("error", onErr)
      }
      videoEl.addEventListener("seeked", onSeeked)
      videoEl.addEventListener("error", onErr)
      videoEl.currentTime = target
    })
    await seeked
    const vw = videoEl.videoWidth || 0
    const vh = videoEl.videoHeight || 0
    if (!vw || !vh) return null
    const maxW = 720
    const scale = Math.min(1, maxW / vw)
    const canvas = document.createElement("canvas")
    canvas.width = Math.max(1, Math.floor(vw * scale))
    canvas.height = Math.max(1, Math.floor(vh * scale))
    const ctx = canvas.getContext("2d")
    if (!ctx) return null
    ctx.drawImage(videoEl, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), "image/jpeg", 0.85),
    )
    if (!blob) return null
    return new File([blob], `thumb-${Date.now()}.jpg`, { type: "image/jpeg" })
  } catch {
    try {
      URL.revokeObjectURL(objectUrl)
    } catch {
      // ignore
    }
    return null
  }
}

function Field({
  label,
  children,
}: {
  label: string
  children: React.ReactNode
}) {
  return (
    <div>
      <div className="mb-2 text-xs font-semibold text-white/75">{label}</div>
      {children}
    </div>
  )
}

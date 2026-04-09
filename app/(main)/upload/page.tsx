"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import VideoLink from "@/components/routing/VideoLink"
import { useRouter } from "next/navigation"
import { FaCheckCircle, FaCloudUploadAlt, FaRobot, FaUser, FaUsers } from "react-icons/fa"
import type { TalentCategory } from "@/lib/types"
import { categoryDisplayLabel } from "@/lib/categoryLabels"
import { CREATOR_TALENT_TYPE_OPTIONS } from "@/lib/parseCategory"
import { creators } from "@/data/videos"

const UPLOAD_CREATOR_OPTIONS = creators.filter((c) => c.id !== "upload")

type UploadPhase = "loading" | "choose" | "solo" | "group" | "ai"

const categories: TalentCategory[] = [
  ...CREATOR_TALENT_TYPE_OPTIONS,
  "inspiring",
  "limitless",
]

export default function UploadPage() {
  const router = useRouter()
  const [phase, setPhase] = useState<UploadPhase>("loading")
  const [dragOver, setDragOver] = useState(false)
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

  const canPublish = useMemo(() => {
    return Boolean(file && title.trim() && description.trim()) && status !== "uploading"
  }, [file, title, description, status])

  useEffect(() => {
    let cancelled = false
    fetch("/api/content-intent")
      .then((r) => r.json())
      .then((data: { contentType?: string | null }) => {
        if (cancelled) return
        if (data.contentType === "solo") setPhase("solo")
        else if (data.contentType === "group") setPhase("group")
        else if (data.contentType === "ai") setPhase("ai")
        else setPhase("choose")
      })
      .catch(() => {
        if (!cancelled) setPhase("choose")
      })
    return () => {
      cancelled = true
    }
  }, [])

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

        // Auto-generate thumbnail (first frame-ish) only if user hasn't selected one.
        if (!userProvidedThumbRef.current) {
          setGeneratingThumb(true)
          const seconds = d > 1 ? Math.min(0.2, d * 0.1) : 0
          const thumbFile = await generateThumbnailFromVideo(videoEl, url, seconds)
          if (!cancelled && thumbFile) setThumb(thumbFile)
        }
      } catch {
        // Ignore thumbnail generation failures (backend will fallback to placeholder)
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

  if (phase === "loading") {
    return (
      <div className="space-y-6">
        <div className="text-sm text-[var(--ts-text-2)]">Checking upload preferences…</div>
      </div>
    )
  }

  if (phase === "choose") {
    const cardBase =
      "group rounded-[var(--ts-radius)] border bg-white/[0.03] p-6 text-left transition duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ts-primary)]/50 focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--ts-bg)]"
    return (
      <div className="space-y-6">
        <div>
          <div className="text-sm text-[var(--ts-text-2)]">Creator upload</div>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">
            What are you posting?
          </h1>
          <p className="mt-2 max-w-[75ch] text-sm text-[var(--ts-text-2)]">
            Pick a content type before you publish — it&apos;s stored with your video and can&apos;t be
            changed later.{" "}
            <span className="font-semibold text-white">Solo</span> and{" "}
            <span className="font-semibold text-white">group</span> uploads use the same pipeline;{" "}
            <span className="font-semibold text-white">AI</span> opens Creator Studio.
          </p>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <button
            type="button"
            onClick={async () => {
              await fetch("/api/content-intent", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ contentType: "solo" }),
              })
              setPhase("solo")
            }}
            className={`${cardBase} border-white/10 hover:border-[var(--ts-primary)]/45 hover:bg-white/[0.05] hover:shadow-[0_12px_40px_-20px_rgba(236,72,153,0.25)]`}
          >
            <div className="grid h-12 w-12 place-items-center rounded-2xl bg-[var(--ts-primary)]/15 ring-1 ring-[var(--ts-primary)]/25">
              <FaUser className="text-xl text-white" />
            </div>
            <h2 className="mt-4 text-lg font-bold text-white">Solo Content</h2>
            <p className="mt-2 text-sm text-[var(--ts-text-2)]">
              Upload your individual performance or personal content.
            </p>
          </button>
          <button
            type="button"
            onClick={async () => {
              await fetch("/api/content-intent", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ contentType: "group" }),
              })
              setPhase("group")
            }}
            className={`${cardBase} border-cyan-500/15 hover:border-cyan-400/40 hover:bg-cyan-950/20 hover:shadow-[0_12px_40px_-20px_rgba(34,211,238,0.2)]`}
          >
            <div className="grid h-12 w-12 place-items-center rounded-2xl bg-cyan-500/15 ring-1 ring-cyan-400/25">
              <FaUsers className="text-xl text-cyan-100" />
            </div>
            <h2 className="mt-4 text-lg font-bold text-white">Group Content</h2>
            <p className="mt-2 text-sm text-[var(--ts-text-2)]">
              Upload group performances like dance, singing, or team activities.
            </p>
          </button>
          <button
            type="button"
            onClick={async () => {
              await fetch("/api/content-intent", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ contentType: "ai" }),
              })
              router.push("/studio/ai")
            }}
            className={`${cardBase} border-violet-500/20 bg-violet-950/15 hover:border-violet-400/45 hover:bg-violet-950/28 hover:shadow-[0_12px_40px_-20px_rgba(139,92,246,0.25)]`}
          >
            <div className="grid h-12 w-12 place-items-center rounded-2xl bg-violet-500/20 ring-1 ring-violet-400/30">
              <FaRobot className="text-xl text-violet-100" />
            </div>
            <h2 className="mt-4 text-lg font-bold text-white">AI Generated Content</h2>
            <p className="mt-2 text-sm text-[var(--ts-text-2)]">
              Upload AI-created or AI-assisted content.
            </p>
          </button>
        </div>
      </div>
    )
  }

  if (phase === "ai") {
    return (
      <div className="space-y-6">
        <div>
          <div className="text-sm text-[var(--ts-text-2)]">Creator upload</div>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">
            AI Generated Content
          </h1>
          <p className="mt-2 max-w-[75ch] text-sm text-[var(--ts-text-2)]">
            You&apos;re set to the AI pipeline. Real camera uploads use a different flow.
          </p>
        </div>
        <div className="ts-card rounded-[var(--ts-radius)] p-6">
          <p className="text-sm text-white/85">
            Continue in <span className="font-semibold text-violet-200">AI Creator Studio</span> to
            generate, process, and publish — everything is labeled{" "}
            <span className="font-semibold text-white">AI Generated</span>.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link
              href="/studio/ai"
              className="inline-flex rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-5 py-2.5 text-sm font-semibold text-white ts-focus-ring"
            >
              Open AI Creator Studio
            </Link>
            <button
              type="button"
              onClick={async () => {
                await fetch("/api/content-intent", { method: "DELETE" })
                setPhase("choose")
              }}
              className="rounded-2xl border border-white/15 bg-white/5 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-white/10 ts-focus-ring"
            >
              Change content type
            </button>
          </div>
        </div>
      </div>
    )
  }

  if (phase !== "solo" && phase !== "group") {
    return null
  }

  const humanLabel = phase === "group" ? "Group Content" : "Solo Content"

  return (
    <div className="space-y-6">
      <div>
        <div className="text-sm text-[var(--ts-text-2)]">Creator upload · {humanLabel}</div>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">
          Upload Talent
        </h1>
        <p className="mt-2 max-w-[75ch] text-sm text-[var(--ts-text-2)]">
          Drag & drop your video, add title and description, optional thumbnail. Daily limits follow
          your AI Trust Score. Content type:{" "}
          <span className="font-semibold text-white">{phase === "group" ? "group" : "solo"}</span>.
        </p>
        <button
          type="button"
          onClick={async () => {
            await fetch("/api/content-intent", { method: "DELETE" })
            setFile(null)
            setTitle("")
            setDescription("")
            setThumb(null)
            setDurationSeconds(null)
            setStatus("idle")
            setUploadedId(null)
            setErrorMessage("")
            setPhase("choose")
          }}
          className="mt-2 text-xs font-semibold text-[var(--ts-accent)] hover:underline ts-focus-ring"
        >
          Change content type
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_420px]">
        <div className="space-y-4">
          <div
            className={[
              "rounded-[var(--ts-radius)] border border-dashed p-6 transition",
              dragOver
                ? "border-[var(--ts-primary)] bg-[var(--ts-primary)]/10"
                : "border-white/10 bg-white/[0.03]",
            ].join(" ")}
            onDragEnter={(e) => {
              e.preventDefault()
              setDragOver(true)
            }}
            onDragOver={(e) => {
              e.preventDefault()
              setDragOver(true)
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault()
              setDragOver(false)
              const f = e.dataTransfer.files?.[0]
              if (f) setFile(f)
            }}
          >
            <div className="flex flex-col items-center gap-3 text-center">
              <div className="grid h-14 w-14 place-items-center rounded-[var(--ts-radius)] bg-[var(--ts-primary)]/15 ring-1 ring-[var(--ts-primary)]/25">
                <FaCloudUploadAlt className="text-xl text-white" />
              </div>
              <div className="text-sm font-semibold text-white">
                Drag and drop your video
              </div>
              <div className="text-sm text-[var(--ts-text-2)]">
                Allowed: .mp4 (recommended). Size limits enforced server-side.
              </div>

              <label className="mt-2 inline-flex cursor-pointer items-center rounded-xl bg-white/5 px-4 py-2 text-sm font-semibold text-white ring-1 ring-white/10 transition hover:bg-white/7 ts-focus-ring">
                Select file
                <input
                  type="file"
                  accept="video/mp4,video/*"
                  className="hidden"
                  onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                />
              </label>

              {file ? (
                <div className="mt-3 w-full rounded-2xl border border-white/5 bg-black/20 px-4 py-3 text-left text-xs text-white/80">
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
                  className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[var(--ts-primary)]/60"
                >
                  {UPLOAD_CREATOR_OPTIONS.map((c) => (
                    <option key={c.id} value={c.id}>
                      @{c.handle} — {c.displayName}
                    </option>
                  ))}
                </select>
                <p className="mt-1.5 text-xs text-white/45">
                  Trust Score sets feed ranking, upload caps, and monetization unlocks.
                </p>
              </Field>

              <Field label="Title">
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-white placeholder:text-white/35 focus:outline-none focus:ring-2 focus:ring-[var(--ts-primary)]/60"
                  placeholder="e.g., Neon Choreo (Short Form Cut)"
                />
              </Field>

              <Field label="Description">
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="min-h-[120px] w-full resize-none rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-white placeholder:text-white/35 focus:outline-none focus:ring-2 focus:ring-[var(--ts-primary)]/60"
                  placeholder="Tell people what makes this performance special…"
                />
              </Field>

              <Field label="Category">
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as TalentCategory)}
                  className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[var(--ts-primary)]/60"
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
                  className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-white placeholder:text-white/35 focus:outline-none focus:ring-2 focus:ring-[var(--ts-primary)]/60"
                  placeholder="Comma-separated skills, e.g. Voice Talent, Acting"
                />
                <p className="mt-1.5 text-xs text-white/45">
                  Extra skill labels only—must differ from your primary category; no duplicate display.
                </p>
              </Field>

              <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 text-xs text-white/70">
                {durationSeconds != null ? (
                  <>
                    Detected length:{" "}
                    <span className="font-semibold text-white">
                      {durationSeconds <= 60 ? "Short" : "Long"}
                    </span>{" "}
                    • {Math.round(durationSeconds)}s
                  </>
                ) : (
                  "Select a video to detect duration."
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <div className="ts-card rounded-[var(--ts-radius)] p-5">
            <div className="text-sm font-semibold text-white">Thumbnail</div>
            <div className="mt-2 text-sm text-[var(--ts-text-2)]">
              Upload a custom thumbnail for a premium cinematic feel.
            </div>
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
            {thumb ? (
              <div className="mt-3 rounded-2xl border border-white/5 bg-black/20 px-4 py-3 text-xs text-white/80">
                <div className="font-semibold text-white">Selected</div>
                <div className="mt-1 truncate">{thumb.name}</div>
              </div>
            ) : null}
          </div>

          <div className="ts-card rounded-[var(--ts-radius)] p-5">
            <div className="text-sm font-semibold text-white">Publish</div>
            <div className="mt-2 text-sm text-[var(--ts-text-2)]">
              Video (.mp4, .webm, .mov, max 100MB). Thumbnail optional (max 5MB).
            </div>
            {status === "success" && uploadedId && (
              <div className="mt-4 flex flex-col gap-2 rounded-2xl border border-white/10 bg-white/5 p-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-green-400">
                  <FaCheckCircle /> Upload complete
                </div>
                <VideoLink
                  href={`/video/${uploadedId}`}
                  videoId={uploadedId}
                  className="text-sm font-medium text-[var(--ts-accent)] hover:underline"
                >
                  Watch video →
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
                form.set("contentType", phase === "group" ? "group" : "solo")
                try {
                  const res = await fetch("/api/upload", { method: "POST", body: form })
                  const data = await res.json().catch(() => ({}))
                  if (!res.ok) {
                    setStatus("error")
                    setErrorMessage(data.error ?? "Upload failed.")
                    return
                  }
                  setStatus("success")
                  setUploadedId(data.id ?? null)
                } catch {
                  setStatus("error")
                  setErrorMessage("Upload failed. Please try again.")
                }
              }}
              className={[
                "mt-4 w-full rounded-2xl px-4 py-3 text-sm font-semibold text-white shadow-[0_14px_34px_rgba(255,59,92,0.22)] transition ts-focus-ring",
                canPublish
                  ? "ts-btn-gradient hover:translate-y-[-1px]"
                  : "bg-white/10 text-white/40 cursor-not-allowed",
              ].join(" ")}
            >
              {status === "uploading" ? "Uploading…" : "Publish"}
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
  // Ensure dimensions are available.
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
      // Setting currentTime triggers seek.
      videoEl.currentTime = target
    })

    // Some browsers require setting src again after seek; objectUrl is already set.
    // Waiting for seeked keeps this reliable.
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

    const fileName = `thumb-${Date.now()}.jpg`
    return new File([blob], fileName, { type: "image/jpeg" })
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


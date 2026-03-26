"use client"

import { useCallback, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import useAnonUserId from "@/lib/useAnonUserId"
import StatusEditor, { type StatusEditorResult } from "@/components/status/StatusEditor"

export default function StatusUploadPage() {
  const router = useRouter()
  const userId = useAnonUserId()

  const [file, setFile] = useState<File | null>(null)
  const [editedBlob, setEditedBlob] = useState<Blob | null>(null)
  const [editedMime, setEditedMime] = useState<string>("")
  const [showEditor, setShowEditor] = useState(false)
  const [caption, setCaption] = useState("")
  const [categoryTag, setCategoryTag] = useState("unique")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const previewUrl = useMemo(() => {
    if (!file) return null
    return URL.createObjectURL(file)
  }, [file])

  const isVideo = Boolean(file?.type.startsWith("video/"))

  const handleExport = useCallback(({ blob, mimeType }: StatusEditorResult) => {
    setEditedBlob(blob)
    setEditedMime(mimeType)
    setShowEditor(false)
  }, [])

  async function submit() {
    const mediaToUpload = editedBlob ?? file
    if (!mediaToUpload) {
      setError("Pick an image or video first.")
      return
    }
    setLoading(true)
    setError(null)
    try {
      const creatorId = "upload"
      const fd = new FormData()
      fd.set("userId", creatorId)
      fd.set("caption", caption)
      fd.set("categoryTag", categoryTag)
      const mediaFile =
        mediaToUpload instanceof File
          ? mediaToUpload
          : new File([mediaToUpload], "status.png", { type: editedMime || "image/png" })
      fd.set("media", mediaFile)

      const res = await fetch("/api/status/upload", {
        method: "POST",
        body: fd,
      })

      if (!res.ok) {
        let data: unknown = null
        try {
          data = await res.json()
        } catch {
          // ignore
        }
        let errMsg: string | null = null
        if (data && typeof data === "object") {
          const maybeErr = (data as Record<string, unknown>).error
          if (typeof maybeErr === "string") errMsg = maybeErr
        }
        throw new Error(errMsg ?? "Upload failed")
      }

      router.push("/")
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed")
    } finally {
      setLoading(false)
    }
  }

  if (showEditor && file && previewUrl) {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="text-sm text-[var(--ts-text-2)]">Talent Status</div>
            <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">Add Status</h1>
            <p className="mt-2 max-w-[70ch] text-sm text-[var(--ts-text-2)]">
              Edit your status with text, stickers, drawings, and filters.
            </p>
          </div>
        </div>
        <div className="ts-card rounded-[var(--ts-radius)] p-5 sm:p-6">
          <StatusEditor
            file={file}
            previewUrl={previewUrl}
            isVideo={isVideo}
            onExport={handleExport}
            onCancel={() => setShowEditor(false)}
          />
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="text-sm text-[var(--ts-text-2)]">Talent Status</div>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">Add Status</h1>
          <p className="mt-2 max-w-[70ch] text-sm text-[var(--ts-text-2)]">
            Share a 24-hour practice update with your audience.
          </p>
        </div>
      </div>

      <div className="ts-card rounded-[var(--ts-radius)] p-5 sm:p-6">
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="space-y-3">
            <label className="block text-sm font-semibold text-white/90">Media</label>
            <input
              type="file"
              accept="image/*,video/*"
              onChange={(e) => {
                const f = e.target.files?.[0] ?? null
                setFile(f)
                setEditedBlob(null)
                setEditedMime("")
              }}
              className="block w-full text-sm text-white/70 file:mr-4 file:rounded-xl file:border file:border-white/10 file:bg-white/5 file:px-4 file:py-2 file:text-white/80"
            />
            <div className="text-xs text-white/50">
              Tip: videos should be short for best autoplay performance.
            </div>

            {previewUrl ? (
              <div className="space-y-2">
                <div className="overflow-hidden rounded-[var(--ts-radius)] border border-white/10 bg-black/20">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {file?.type.startsWith("video/") ? (
                    <video src={previewUrl} controls className="h-auto w-full" />
                  ) : (
                    <img src={previewUrl} alt="" className="h-auto w-full object-contain" loading="lazy" />
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setShowEditor(true)}
                  className="ts-glow-hover w-full rounded-xl border border-white/20 bg-white/5 px-4 py-2.5 text-sm font-semibold text-white ts-focus-ring hover:bg-white/10"
                >
                  ✏️ Edit (text, stickers, draw, filters)
                </button>
              </div>
            ) : null}
          </div>

          <div className="space-y-4">
            <label className="block text-sm font-semibold text-white/90">Caption (optional)</label>
            <textarea
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              maxLength={200}
              className="min-h-[120px] w-full resize-none rounded-[var(--ts-radius)] border border-white/10 bg-black/20 px-4 py-3 text-sm text-white placeholder:text-white/35 focus:outline-none ts-focus-ring"
              placeholder="e.g. 20 minutes practice — getting sharper."
            />

            {error ? <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-200">{error}</div> : null}

            <button
              onClick={() => void submit()}
              disabled={loading}
              className="ts-glow-hover inline-flex w-full items-center justify-center rounded-[var(--ts-radius)] ts-btn-gradient px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-[var(--ts-primary)]/20 transition disabled:opacity-60 ts-focus-ring"
            >
              {loading ? "Uploading..." : "Upload Status"}
            </button>

            <div className="text-xs text-white/55">
              Viewer id: {userId ? userId.slice(0, 14) + "..." : "loading"}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}


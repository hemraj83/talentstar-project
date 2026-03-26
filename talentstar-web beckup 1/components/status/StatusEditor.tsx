"use client"

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react"

export type TextOverlay = {
  id: string
  text: string
  x: number
  y: number
  scale: number
  color: string
}

export type StickerOverlay = {
  id: string
  emoji: string
  x: number
  y: number
  scale: number
}

export type FilterPreset = "none" | "warm" | "cool" | "cinematic" | "vivid"

const EMOJIS = ["🔥", "⭐", "💪", "🎯", "✨", "❤️", "👍", "🎵", "🏆", "💯", "🌟", "🎬", "👏", "🙌", "💎"]

const FILTER_PRESETS: Record<FilterPreset, string> = {
  none: "none",
  warm: "sepia(0.3) saturate(1.2) brightness(1.05)",
  cool: "hue-rotate(15deg) saturate(0.9) contrast(1.05)",
  cinematic: "contrast(1.15) saturate(0.85) sepia(0.1)",
  vivid: "saturate(1.4) contrast(1.1)",
}

type Tool = "text" | "stickers" | "draw" | "music" | "filters"

export type StatusEditorResult = {
  blob: Blob
  mimeType: string
}

type Props = {
  file: File
  previewUrl: string
  isVideo: boolean
  onExport: (result: StatusEditorResult) => void
  onCancel: () => void
}

export default function StatusEditor({
  file,
  previewUrl,
  isVideo,
  onExport,
  onCancel,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const drawCanvasRef = useRef<HTMLCanvasElement>(null)

  const [tool, setTool] = useState<Tool>("text")
  const [textOverlays, setTextOverlays] = useState<TextOverlay[]>([])
  const [stickerOverlays, setStickerOverlays] = useState<StickerOverlay[]>([])
  const [brightness, setBrightness] = useState(100)
  const [contrast, setContrast] = useState(100)
  const [filterPreset, setFilterPreset] = useState<FilterPreset>("none")
  const [musicVolume, setMusicVolume] = useState(80)
  const [drawColor, setDrawColor] = useState("#ffffff")
  const [drawing, setDrawing] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [dragStart, setDragStart] = useState<{ overlay: TextOverlay | StickerOverlay } | null>(null)

  const drawPathsRef = useRef<{ color: string; points: { x: number; y: number }[] }[]>([])
  const [drawPaths, setDrawPaths] = useState<{ color: string; points: { x: number; y: number }[] }[]>([])

  const canEditOverlays = !isVideo

  const filterStyle = useMemo(() => {
    const preset = FILTER_PRESETS[filterPreset]
    const b = brightness / 100
    const c = contrast / 100
    const custom = `brightness(${b}) contrast(${c})`
    return preset === "none" ? custom : `${preset} ${custom}`
  }, [brightness, contrast, filterPreset])

  const addText = useCallback(() => {
    if (!canEditOverlays) return
    const id = `txt_${Date.now()}`
    setTextOverlays((prev) => [
      ...prev,
      { id, text: "Add text", x: 0.25, y: 0.4, scale: 1, color: "#ffffff" },
    ])
    setSelectedId(id)
  }, [canEditOverlays])

  const addSticker = useCallback(
    (emoji: string) => {
      if (!canEditOverlays) return
      const id = `stk_${Date.now()}`
      setStickerOverlays((prev) => [
        ...prev,
        { id, emoji, x: 0.35, y: 0.4, scale: 1 },
      ])
      setSelectedId(id)
    },
    [canEditOverlays],
  )

  const updateText = useCallback((id: string, updates: Partial<TextOverlay>) => {
    setTextOverlays((prev) =>
      prev.map((t) => (t.id === id ? { ...t, ...updates } : t)),
    )
  }, [])

  const handleContainerMouseDown = useCallback(
    (e: React.MouseEvent) => {
      if (e.target !== e.currentTarget) return
      setSelectedId(null)
    },
    [],
  )

  const handleOverlayMouseDown = useCallback(
    (e: React.MouseEvent, overlay: TextOverlay | StickerOverlay) => {
      e.stopPropagation()
      setSelectedId(overlay.id)
      setDragStart({ overlay })
    },
    [],
  )

  useEffect(() => {
    if (!dragStart) return
    const onMove = (e: MouseEvent) => {
      const rect = containerRef.current?.getBoundingClientRect()
      if (!rect) return
      const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
      const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height))
      if ("text" in dragStart.overlay) {
        updateText(dragStart.overlay.id, { x, y })
      } else {
        setStickerOverlays((prev) =>
          prev.map((s) =>
            s.id === dragStart.overlay.id ? { ...s, x, y } : s,
          ),
        )
      }
    }
    const onUp = () => setDragStart(null)
    window.addEventListener("mousemove", onMove)
    window.addEventListener("mouseup", onUp)
    return () => {
      window.removeEventListener("mousemove", onMove)
      window.removeEventListener("mouseup", onUp)
    }
  }, [dragStart, updateText])

  const removeSelected = useCallback(() => {
    if (!selectedId) return
    setTextOverlays((prev) => prev.filter((t) => t.id !== selectedId))
    setStickerOverlays((prev) => prev.filter((s) => s.id !== selectedId))
    setSelectedId(null)
  }, [selectedId])

  const drawStart = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      if (!canEditOverlays || tool !== "draw") return
      const rect = drawCanvasRef.current?.getBoundingClientRect()
      if (!rect) return
      const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
      const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height))
      setDrawing(true)
      setDrawPaths((prev) => [
        ...prev,
        { color: drawColor, points: [{ x, y }] },
      ])
    },
    [canEditOverlays, tool, drawColor],
  )

  const drawMove = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      if (!drawing || drawPaths.length === 0) return
      const rect = drawCanvasRef.current?.getBoundingClientRect()
      if (!rect) return
      const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
      const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height))
      setDrawPaths((prev) => {
        const last = prev[prev.length - 1]
        return [
          ...prev.slice(0, -1),
          { ...last, points: [...last.points, { x, y }] },
        ]
      })
    },
    [drawing],
  )

  const drawEnd = useCallback(() => setDrawing(false), [])

  useEffect(() => {
    const canvas = drawCanvasRef.current
    if (!canvas || !canEditOverlays) return
    const ctx = canvas.getContext("2d")
    if (!ctx) return
    const rect = canvas.getBoundingClientRect()
    canvas.width = rect.width
    canvas.height = rect.height
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.lineCap = "round"
    ctx.lineJoin = "round"
    ctx.lineWidth = 4
    drawPaths.forEach((path) => {
      if (path.points.length < 2) return
      ctx.strokeStyle = path.color
      ctx.beginPath()
      ctx.moveTo(path.points[0].x * canvas.width, path.points[0].y * canvas.height)
      path.points.slice(1).forEach((p) => {
        ctx.lineTo(p.x * canvas.width, p.y * canvas.height)
      })
      ctx.stroke()
    })
  }, [drawPaths, canEditOverlays])

  const clearDrawing = useCallback(() => setDrawPaths([]), [])

  const exportImage = useCallback(async () => {
    if (isVideo) {
      onExport({ blob: file, mimeType: file.type })
      return
    }
    const canvas = document.createElement("canvas")
    const img = new Image()
    img.crossOrigin = "anonymous"
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve()
      img.onerror = reject
      img.src = previewUrl
    })
    const w = 1080
    const h = 1920
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext("2d")
    if (!ctx) return
    ctx.filter = filterStyle
    ctx.drawImage(img, 0, 0, w, h)
    ctx.filter = "none"
    textOverlays.forEach((t) => {
      ctx.font = `${Math.round(48 * t.scale)}px system-ui, sans-serif`
      ctx.fillStyle = t.color
      ctx.textAlign = "center"
      ctx.textBaseline = "middle"
      ctx.fillText(t.text, t.x * w, t.y * h)
    })
    stickerOverlays.forEach((s) => {
      ctx.font = `${Math.round(48 * s.scale)}px system-ui, sans-serif`
      ctx.textAlign = "center"
      ctx.textBaseline = "middle"
      ctx.fillText(s.emoji, s.x * w, s.y * h)
    })
    drawPaths.forEach((path) => {
      if (path.points.length < 2) return
      ctx.strokeStyle = path.color
      ctx.lineWidth = 8
      ctx.lineCap = "round"
      ctx.lineJoin = "round"
      ctx.beginPath()
      ctx.moveTo(path.points[0].x * w, path.points[0].y * h)
      path.points.slice(1).forEach((p) => {
        ctx.lineTo(p.x * w, p.y * h)
      })
      ctx.stroke()
    })
    canvas.toBlob(
      (blob) => {
        if (blob) onExport({ blob, mimeType: "image/png" })
      },
      "image/png",
      0.95,
    )
  }, [
    isVideo,
    file,
    previewUrl,
    filterStyle,
    textOverlays,
    stickerOverlays,
    drawPaths,
    onExport,
  ])

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold text-white">Edit status</h2>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-xl border border-white/20 bg-white/5 px-4 py-2 text-sm font-semibold text-white ts-focus-ring hover:bg-white/10"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void exportImage()}
            className="rounded-xl ts-btn-gradient px-4 py-2 text-sm font-semibold text-white ts-focus-ring hover:opacity-90"
          >
            Done
          </button>
        </div>
      </div>

      {/* Preview area */}
      <div
        ref={containerRef}
        className="relative mx-auto aspect-[9/16] w-full max-w-[320px] overflow-hidden rounded-2xl bg-black ring-1 ring-white/10"
        onMouseDown={handleContainerMouseDown}
      >
        {isVideo ? (
          <video
            src={previewUrl}
            className="absolute inset-0 h-full w-full object-contain"
            style={{ filter: filterStyle }}
            muted
            loop
            playsInline
            autoPlay
          />
        ) : (
          <img
            src={previewUrl}
            alt=""
            className="absolute inset-0 h-full w-full object-contain"
            style={{ filter: filterStyle }}
          />
        )}
        {canEditOverlays && (
          <>
            {textOverlays.map((t) => (
              <div
                key={t.id}
                className="absolute cursor-move select-none"
                style={{
                  left: `${t.x * 100}%`,
                  top: `${t.y * 100}%`,
                  transform: `translate(-50%, -50%) scale(${t.scale})`,
                }}
                onMouseDown={(e) => handleOverlayMouseDown(e, t)}
              >
                <span
                  className="text-2xl font-bold drop-shadow-[0_2px_8px_rgba(0,0,0,0.8)]"
                  style={{ color: t.color }}
                >
                  {t.text}
                </span>
                {selectedId === t.id && (
                  <div className="absolute -right-2 -top-2 flex gap-1">
                    <input
                      type="color"
                      value={t.color}
                      onChange={(e) =>
                        updateText(t.id, { color: e.target.value })
                      }
                      className="h-6 w-6 cursor-pointer rounded border border-white/30"
                    />
                    <input
                      type="range"
                      min="0.5"
                      max="2"
                      step="0.1"
                      value={t.scale}
                      onChange={(e) =>
                        updateText(t.id, {
                          scale: parseFloat(e.target.value),
                        })
                      }
                      className="w-16"
                    />
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        removeSelected()
                      }}
                      className="rounded bg-red-500/80 px-1.5 text-xs text-white"
                    >
                      ×
                    </button>
                  </div>
                )}
              </div>
            ))}
            {stickerOverlays.map((s) => (
              <div
                key={s.id}
                className="absolute cursor-move select-none text-3xl"
                style={{
                  left: `${s.x * 100}%`,
                  top: `${s.y * 100}%`,
                  transform: `translate(-50%, -50%) scale(${s.scale})`,
                }}
                onMouseDown={(e) => handleOverlayMouseDown(e, s)}
              >
                {s.emoji}
                {selectedId === s.id && (
                  <div className="absolute -right-2 -top-2 flex gap-1">
                    <input
                      type="range"
                      min="0.5"
                      max="2"
                      step="0.1"
                      value={s.scale}
                      onChange={(e) =>
                        setStickerOverlays((prev) =>
                          prev.map((st) =>
                            st.id === s.id
                              ? { ...st, scale: parseFloat(e.target.value) }
                              : st,
                          ),
                        )
                      }
                      className="w-16"
                    />
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        removeSelected()
                      }}
                      className="rounded bg-red-500/80 px-1.5 text-xs text-white"
                    >
                      ×
                    </button>
                  </div>
                )}
              </div>
            ))}
            <canvas
              ref={drawCanvasRef}
              className={`absolute inset-0 h-full w-full touch-none ${
                tool === "draw" ? "cursor-crosshair" : "pointer-events-none"
              }`}
              onMouseDown={drawStart}
              onMouseMove={drawMove}
              onMouseUp={drawEnd}
              onMouseLeave={drawEnd}
            />
          </>
        )}
      </div>

      {/* Toolbar */}
      <div className="flex flex-wrap gap-2 rounded-xl border border-white/10 bg-black/35 p-2">
        {(["text", "stickers", "draw", "music", "filters"] as const).map(
          (t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTool(t)}
              className={`rounded-lg px-3 py-2 text-xs font-semibold capitalize transition ts-focus-ring ${
                tool === t
                  ? "bg-[var(--ts-primary)] text-white"
                  : "bg-white/10 text-white/80 hover:bg-white/15"
              }`}
            >
              {t}
            </button>
          ),
        )}
      </div>

      {/* Tool panels */}
      {tool === "text" && (
        <div className="space-y-2 rounded-xl border border-white/10 bg-black/25 p-3">
          {canEditOverlays ? (
            <>
              <button
                type="button"
                onClick={addText}
                className="rounded-lg bg-white/10 px-4 py-2 text-sm font-semibold text-white ts-focus-ring hover:bg-white/15"
              >
                + Add text
              </button>
              {selectedId &&
                textOverlays.find((t) => t.id === selectedId) && (
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={
                        textOverlays.find((t) => t.id === selectedId)?.text ??
                        ""
                      }
                      onChange={(e) =>
                        updateText(selectedId, { text: e.target.value })
                      }
                      className="flex-1 rounded-lg border border-white/20 bg-black/20 px-3 py-2 text-sm text-white placeholder:text-white/40"
                      placeholder="Type here..."
                    />
                  </div>
                )}
            </>
          ) : (
            <p className="text-xs text-white/55">
              Text and stickers are available for images only.
            </p>
          )}
        </div>
      )}

      {tool === "stickers" && (
        <div className="space-y-2 rounded-xl border border-white/10 bg-black/25 p-3">
          {canEditOverlays ? (
            <div className="flex flex-wrap gap-2">
              {EMOJIS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => addSticker(emoji)}
                  className="rounded-lg bg-white/10 p-2 text-2xl transition hover:bg-white/20 ts-focus-ring"
                >
                  {emoji}
                </button>
              ))}
            </div>
          ) : (
            <p className="text-xs text-white/55">
              Stickers are available for images only.
            </p>
          )}
        </div>
      )}

      {tool === "draw" && (
        <div className="space-y-2 rounded-xl border border-white/10 bg-black/25 p-3">
          {canEditOverlays ? (
            <>
              <div className="flex items-center gap-3">
                <label className="text-xs font-semibold text-white/80">
                  Color
                </label>
                <input
                  type="color"
                  value={drawColor}
                  onChange={(e) => setDrawColor(e.target.value)}
                  className="h-8 w-12 cursor-pointer rounded border border-white/20"
                />
                <button
                  type="button"
                  onClick={clearDrawing}
                  className="rounded-lg bg-red-500/20 px-3 py-1.5 text-xs font-semibold text-red-200 ts-focus-ring hover:bg-red-500/30"
                >
                  Clear
                </button>
              </div>
              <p className="text-xs text-white/55">
                Draw on the preview above. Hold and drag to draw.
              </p>
            </>
          ) : (
            <p className="text-xs text-white/55">
              Drawing is available for images only.
            </p>
          )}
        </div>
      )}

      {tool === "music" && (
        <div className="space-y-2 rounded-xl border border-white/10 bg-black/25 p-3">
          <div className="flex items-center justify-between gap-3">
            <span className="text-2xl">🎵</span>
            <div className="flex-1">
              <div className="text-sm font-semibold text-white">
                Background music
              </div>
              <div className="text-xs text-white/55">
                Coming soon — music library in development
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-white/55">Vol</span>
              <input
                type="range"
                min="0"
                max="100"
                value={musicVolume}
                onChange={(e) => setMusicVolume(parseInt(e.target.value, 10))}
                className="w-20"
                disabled
              />
            </div>
          </div>
        </div>
      )}

      {tool === "filters" && (
        <div className="space-y-3 rounded-xl border border-white/10 bg-black/25 p-3">
          {isVideo && (
            <p className="text-xs text-amber-200/80">
              Video: filters apply to preview only. Export uses original video.
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            {(["none", "warm", "cool", "cinematic", "vivid"] as const).map(
              (p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setFilterPreset(p)}
                  className={`rounded-lg px-3 py-2 text-xs font-semibold capitalize transition ts-focus-ring ${
                    filterPreset === p
                      ? "bg-[var(--ts-primary)] text-white"
                      : "bg-white/10 text-white/80 hover:bg-white/15"
                  }`}
                >
                  {p}
                </button>
              ),
            )}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-white/80">
                Brightness
              </label>
              <input
                type="range"
                min="50"
                max="150"
                value={brightness}
                onChange={(e) =>
                  setBrightness(parseInt(e.target.value, 10))
                }
                className="mt-1 w-full"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-white/80">
                Contrast
              </label>
              <input
                type="range"
                min="50"
                max="150"
                value={contrast}
                onChange={(e) =>
                  setContrast(parseInt(e.target.value, 10))
                }
                className="mt-1 w-full"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

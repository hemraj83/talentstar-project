"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"

const STORAGE_KEY = "talentstar-admin-secret"

export default function AdminHelpPage() {
  const [secret, setSecret] = useState("")

  useEffect(() => {
    try {
      const s = sessionStorage.getItem(STORAGE_KEY)
      if (s) setSecret(s)
    } catch {
      // ignore
    }
  }, [])
  const [jsonText, setJsonText] = useState("")
  const [status, setStatus] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const getToken = useCallback(() => {
    return (
      secret.trim() ||
      (typeof window !== "undefined" ? sessionStorage.getItem(STORAGE_KEY) ?? "" : "")
    )
  }, [secret])

  const authHeader = useCallback(() => {
    const s = getToken()
    return s ? { Authorization: `Bearer ${s}` } : {}
  }, [getToken])

  const load = useCallback(async () => {
    setLoading(true)
    setStatus(null)
    try {
      const s = getToken()
      if (s && typeof window !== "undefined") sessionStorage.setItem(STORAGE_KEY, s.trim())
      const res = await fetch("/api/admin/help", { headers: authHeader() as HeadersInit })
      const data = await res.json()
      if (!res.ok) {
        setStatus(data?.error ?? "Load failed")
        return
      }
      setJsonText(JSON.stringify(data, null, 2))
      setStatus(`Loaded (helpVersion ${data.helpVersion ?? "?"})`)
    } catch {
      setStatus("Network error")
    } finally {
      setLoading(false)
    }
  }, [authHeader, getToken])

  const publish = useCallback(async () => {
    setLoading(true)
    setStatus(null)
    try {
      const s = getToken()
      if (s && typeof window !== "undefined") sessionStorage.setItem(STORAGE_KEY, s.trim())
      const parsed = JSON.parse(jsonText) as unknown
      const res = await fetch("/api/admin/help", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          ...(authHeader() as Record<string, string>),
        },
        body: JSON.stringify(parsed),
      })
      const data = (await res.json()) as { ok?: boolean; helpVersion?: number; error?: string }
      if (!res.ok) {
        setStatus(data?.error ?? "Publish failed")
        return
      }
      setStatus(`Published — helpVersion ${data.helpVersion ?? "?"}`)
      if (data.helpVersion != null) {
        setJsonText((t) => {
          try {
            const o = JSON.parse(t) as { helpVersion?: number }
            o.helpVersion = data.helpVersion
            return JSON.stringify(o, null, 2)
          } catch {
            return t
          }
        })
      }
    } catch {
      setStatus("Invalid JSON or network error")
    } finally {
      setLoading(false)
    }
  }, [authHeader, getToken, jsonText])

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-10">
      <div>
        <Link href="/settings/help" className="text-sm text-[var(--ts-text-2)] hover:text-[var(--ts-primary)]">
          ← Help Center (public)
        </Link>
        <h1 className="mt-4 text-2xl font-extrabold">Admin — Help content</h1>
        <p className="mt-2 text-sm text-[var(--ts-text-2)]">
          Uses <code className="rounded bg-white/10 px-1">ADMIN_SECRET</code> from the server environment.
          Paste the same value below; it is stored in session storage for this tab only.
        </p>
      </div>

      <div className="space-y-2">
        <label className="text-xs font-medium text-[var(--ts-text-2)]">Admin secret</label>
        <input
          type="password"
          autoComplete="off"
          value={secret}
          onChange={(e) => setSecret(e.target.value)}
          className="w-full rounded-[var(--ts-radius)] border border-white/10 bg-white/5 px-4 py-2 text-sm text-white"
          placeholder="Bearer token value"
        />
      </div>

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="rounded-xl bg-white/10 px-4 py-2 text-sm font-semibold text-white hover:bg-white/15 disabled:opacity-50"
        >
          Load current
        </button>
        <button
          type="button"
          onClick={() => void publish()}
          disabled={loading || !jsonText.trim()}
          className="rounded-xl bg-[var(--ts-primary)] px-4 py-2 text-sm font-semibold text-white hover:opacity-95 disabled:opacity-50"
        >
          Publish changes
        </button>
      </div>

      {status && <p className="text-sm text-[var(--ts-text-2)]">{status}</p>}

      <div className="space-y-2">
        <label className="text-xs font-medium text-[var(--ts-text-2)]">help-content.json (full)</label>
        <textarea
          value={jsonText}
          onChange={(e) => setJsonText(e.target.value)}
          rows={28}
          className="w-full rounded-[var(--ts-radius)] border border-white/10 bg-[var(--ts-bg-card)] p-4 font-mono text-xs text-white/90"
          spellCheck={false}
        />
      </div>
    </div>
  )
}

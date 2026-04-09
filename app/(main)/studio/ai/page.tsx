import Link from "next/link"
import { cookies } from "next/headers"
import { CONTENT_UPLOAD_TYPE_COOKIE } from "@/lib/contentUploadCookie"
import AiStudioClient from "./AiStudioClient"

export default async function AiStudioPage() {
  const cookieStore = await cookies()
  const allowed = cookieStore.get(CONTENT_UPLOAD_TYPE_COOKIE)?.value === "ai"

  if (!allowed) {
    return (
      <div className="mx-auto max-w-lg space-y-4 rounded-[var(--ts-radius)] border border-white/10 bg-white/[0.03] p-8 text-center">
        <h1 className="text-xl font-extrabold tracking-tight text-white">AI Creator Studio</h1>
        <p className="text-sm text-[var(--ts-text-2)]">
          This workspace is only available after you choose{" "}
          <span className="font-semibold text-white">AI Generated Content</span> on the upload flow.
          Real camera uploads stay on the standard upload page.
        </p>
        <Link
          href="/upload"
          className="inline-flex rounded-2xl ts-btn-gradient px-5 py-2.5 text-sm font-semibold text-white ts-focus-ring"
        >
          Choose content type on Upload
        </Link>
      </div>
    )
  }

  return <AiStudioClient />
}

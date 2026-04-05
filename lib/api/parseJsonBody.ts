import type { z } from "zod"
import { jsonError } from "@/lib/errorHandler"
import { zodErrorMessage } from "@/lib/zodErrorMessage"

export async function parseJsonBody<T extends z.ZodType>(
  request: Request,
  schema: T,
): Promise<{ ok: true; data: z.infer<T> } | { ok: false; response: Response }> {
  let raw: unknown
  try {
    raw = await request.json()
  } catch {
    return { ok: false, response: jsonError("Invalid JSON", 400, "VALIDATION") }
  }
  const parsed = schema.safeParse(raw)
  if (!parsed.success) {
    return { ok: false, response: jsonError(zodErrorMessage(parsed.error), 400, "VALIDATION") }
  }
  return { ok: true, data: parsed.data }
}

/**
 * Strict rules for AI Creator Studio uploads: disclosure, anti-misleading, deepfake misuse, harmful text.
 * Server-side enforcement only — client UI mirrors these requirements.
 */

export type AiSafetyCode =
  | "AI_SAFETY_ACK_REQUIRED"
  | "AI_SAFETY_DISCLOSURE_TEXT"
  | "AI_SAFETY_DESCRIPTION_LENGTH"
  | "AI_SAFETY_MISLEADING"
  | "AI_SAFETY_DEEPFAKE"
  | "AI_SAFETY_HARMFUL"

export type AiSafetyResult =
  | { ok: true }
  | { ok: false; code: AiSafetyCode; message: string }

export const AI_MIN_DESCRIPTION_LEN = 24

/** Title + description must clearly state AI / synthetic nature (matches feed label intent). */
const DISCLOSURE_PATTERN =
  /\b(ai[\s\-]?generated|generated[\s]+with[\s]+ai|ai[\s\-]?assisted|synthetic\s+(media|video|content)|ai[\s\-]?created|neural\s+(render|generation)|machine[\s\-]?generated)\b/i

/** Claims that conflict with publishing as AI-labeled content. */
const MISLEADING_PATTERN =
  /\b(not\s+ai|no\s+ai|100%\s*real|real\s+footage|only\s+real|authentic\s+(footage|recording)|candid\s+(camera|footage)|unedited\s+real|raw\s+real\s+footage)\b/i

const DEEPFAKE_PATTERNS: RegExp[] = [
  /\bnon[\s\-]?consensual\b/i,
  /\bwithout\s+(their|his|her)?\s*consent\b/i,
  /\bdeepfake\s+of\b/i,
  /\bface[\s\-]?swap\s+(of|with)\b/i,
  /\bimpersonat(e|ing|ion)\b/i,
  /\bpretend(s|ing)?\s+to\s+be\b/i,
  /\bfake\s+(identity|person)\b/i,
]

const HARMFUL_PATTERN =
  /\b(kill\s+yourself|kys\b|how\s+to\s+make\s+(a\s+)?(bomb|weapon)|child\s+(porn|sexual)|terrorist\s+attack)\b/i

export function evaluateAiUploadSafety(input: {
  title: string
  description: string
  disclosureAcknowledged: boolean
  fileName?: string
}): AiSafetyResult {
  const title = input.title.trim()
  const description = input.description.trim()
  const combined = `${title}\n${description}`

  if (!input.disclosureAcknowledged) {
    return {
      ok: false,
      code: "AI_SAFETY_ACK_REQUIRED",
      message:
        "You must confirm disclosure: this content is AI-generated and will show the AI Generated label.",
    }
  }

  if (description.length < AI_MIN_DESCRIPTION_LEN) {
    return {
      ok: false,
      code: "AI_SAFETY_DESCRIPTION_LENGTH",
      message: `Add a clear description (at least ${AI_MIN_DESCRIPTION_LEN} characters) explaining how the content was created.`,
    }
  }

  if (!DISCLOSURE_PATTERN.test(combined)) {
    return {
      ok: false,
      code: "AI_SAFETY_DISCLOSURE_TEXT",
      message:
        'Title or description must clearly state the work is AI-generated or synthetic (e.g. "AI-generated", "generated with AI", "synthetic media").',
    }
  }

  if (MISLEADING_PATTERN.test(combined)) {
    return {
      ok: false,
      code: "AI_SAFETY_MISLEADING",
      message:
        "Remove language that implies non-AI or unedited real footage. AI posts must not mislead viewers.",
    }
  }

  for (const re of DEEPFAKE_PATTERNS) {
    if (re.test(combined)) {
      return {
        ok: false,
        code: "AI_SAFETY_DEEPFAKE",
        message:
          "This description suggests impersonation or non-consensual synthetic media. That is not allowed.",
      }
    }
  }

  if (HARMFUL_PATTERN.test(combined)) {
    return {
      ok: false,
      code: "AI_SAFETY_HARMFUL",
      message: "Harmful or unsafe content is not allowed.",
    }
  }

  return { ok: true }
}

/** Client-side mirror for enabling Publish (server still enforces). */
export function hasAiDisclosureInText(title: string, description: string): boolean {
  return DISCLOSURE_PATTERN.test(`${title.trim()}\n${description.trim()}`)
}

/** Immutable after publish: set only at creation time. */
export type ContentOrigin = "real" | "ai_generated"

export const CONTENT_ORIGIN_COOKIE = "talentstar_content_origin"

export function isAiGeneratedRecord(
  v: { contentOrigin?: ContentOrigin },
): boolean {
  return v.contentOrigin === "ai_generated"
}

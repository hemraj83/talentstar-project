/** Immutable after publish: set only at creation time. */
export type ContentOrigin = "real" | "ai_generated"

export function isAiGeneratedRecord(
  v: { contentOrigin?: ContentOrigin },
): boolean {
  return v.contentOrigin === "ai_generated"
}

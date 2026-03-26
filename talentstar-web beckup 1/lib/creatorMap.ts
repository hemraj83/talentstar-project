import type { Creator } from "@/lib/types"

export function creatorMapFromList(creators: Creator[]): Map<string, Creator> {
  return new Map(creators.map((c) => [c.id, c]))
}

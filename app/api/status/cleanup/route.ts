// ⚠️ UNUSED / EXTERNAL API
// verify before deletion

import { NextResponse } from "next/server"
import { cleanupExpiredStatuses } from "@/lib/statusStore"

export async function DELETE() {
  const res = await cleanupExpiredStatuses()
  return NextResponse.json(res)
}


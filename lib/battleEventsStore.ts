import path from "path"
import { safeRead, safeWrite } from "@/lib/safeJson"
const FILE = path.join(process.cwd(), "data", "battleEvents.json")

export type BattleEventRow = {
  id: string
  battleId: string
  type: string
  payload: Record<string, unknown>
  atISO: string
}

type Store = { version: number; events: BattleEventRow[] }

async function load(): Promise<Store> {
  const p = await safeRead<Store>(FILE, { version: 1, events: [] })
  return p?.version === 1 && Array.isArray(p.events) ? p : { version: 1, events: [] }
}

async function save(s: Store): Promise<void> {
  await safeWrite(FILE, s)
}

export async function appendBattleEvent(
  battleId: string,
  type: string,
  payload: Record<string, unknown>,
): Promise<BattleEventRow> {
  const store = await load()
  const row: BattleEventRow = {
    id: `bevt_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
    battleId,
    type,
    payload,
    atISO: new Date().toISOString(),
  }
  store.events.unshift(row)
  store.events = store.events.slice(0, 5000)
  await save(store)
  return row
}

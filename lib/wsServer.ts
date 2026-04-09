/**
 * Battle WebSocket support removed. Stubs keep imports stable if any legacy code path remains.
 */

import type { Server } from "http"

export function attachBattleWebSocketServer(_server: Server): void {}

export function closeBattleWebSocketServer(): void {}

export function broadcastToRoom(_battleId: string, _data: Record<string, unknown>): void {}

export function notifyBattleChange(_battleId: string): void {}

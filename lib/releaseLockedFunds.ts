/**
 * Creator 7-day hold: locked → earning after eligibility.
 * Implementation lives in db.ts (single lock with wallets + transactions).
 */

export {
  releaseLockedFunds,
  CREATOR_HOLD_MS,
  type ReleaseLockedFundsResult,
} from "./db"

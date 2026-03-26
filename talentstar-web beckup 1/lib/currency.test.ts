import { describe, it, expect, beforeEach } from "vitest"
import {
  convertCoinsToUSD,
  convertUSDToCurrency,
  convertCoinsToCurrency,
  sanitizeCoins,
  sanitizeFiatCurrency,
  invalidateCurrencyCaches,
} from "./currency"

beforeEach(() => {
  invalidateCurrencyCaches()
})

describe("sanitize", () => {
  it("blocks negative coins", () => {
    expect(sanitizeCoins(-100)).toBe(0)
    expect(sanitizeCoins(NaN)).toBe(0)
  })

  it("invalid fiat falls back to USD", () => {
    expect(sanitizeFiatCurrency("XXX")).toBe("USD")
    expect(sanitizeFiatCurrency("inr")).toBe("INR")
  })
})

describe("convertCoinsToUSD", () => {
  it("1000 coins at 0.001 USD/coin = 1 USD", async () => {
    const usd = await convertCoinsToUSD(1000)
    expect(usd).toBe(1)
  })
})

describe("convertUSDToCurrency", () => {
  it("USD to INR uses rate table (83)", async () => {
    const inr = await convertUSDToCurrency(1, "INR")
    expect(inr).toBe(83)
  })

  it("USD to EUR uses rate table (0.92)", async () => {
    const eur = await convertUSDToCurrency(1, "EUR")
    expect(eur).toBe(0.92)
  })

  it("USD passthrough", async () => {
    expect(await convertUSDToCurrency(15.5, "USD")).toBe(15.5)
  })
})

describe("convertCoinsToCurrency", () => {
  it("1000 coins → INR correct (1 USD → 83 INR)", async () => {
    const inr = await convertCoinsToCurrency(1000, "INR")
    expect(inr).toBe(83)
  })
})

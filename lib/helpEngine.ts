/**
 * Dynamic help content — data/help-content.json
 * Sections + items with per-locale strings; helpVersion bumps on any change.
 * Strings resolve with the same rules as `lib/i18n`: locale → English → empty.
 */

import path from "path"
import { safeReadWithStatus, safeWrite } from "@/lib/safeJson"
import type { Locale } from "@/lib/i18n"
import { normalizeLocale, resolveLocalizedString } from "@/lib/i18n"
import type { GiftDef } from "@/lib/liveGiftStore"
import { getGifts } from "@/lib/liveGiftStore"

const DATA_DIR = path.join(process.cwd(), "data")
const HELP_JSON = path.join(DATA_DIR, "help-content.json")

/** Stored JSON may omit hi/gu; English is the canonical fallback. */
export type HelpLocales = Partial<Record<Locale, string>> & { en?: string }

export type HelpItemRecord = {
  id: string
  title: HelpLocales
  body: HelpLocales
  /** Manual entries vs catalog-synced gifts */
  source?: "manual" | "gift-catalog"
  /** e.g. gift id when source is gift-catalog */
  featureRef?: string
}

export type HelpSectionRecord = {
  title: HelpLocales
  items: HelpItemRecord[]
}

export type HelpContentFile = {
  helpVersion: number
  sections: Record<string, HelpSectionRecord>
}

const DEFAULT_SECTION_ORDER = ["wallet", "live", "gift", "referral", "competition"] as const

let writeQueue: Promise<void> = Promise.resolve()

function queueWrite(fn: () => Promise<void>): Promise<void> {
  const next = writeQueue.then(fn)
  writeQueue = next.catch(() => {})
  return next
}

function pickLocale(text: HelpLocales | undefined, lang: Locale): string {
  return resolveLocalizedString(text, lang, "")
}

function makeId(): string {
  return `help_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`
}

function isValidHelp(x: unknown): x is HelpContentFile {
  return (
    !!x &&
    typeof x === "object" &&
    !Array.isArray(x) &&
    typeof (x as HelpContentFile).helpVersion === "number" &&
    typeof (x as HelpContentFile).sections === "object" &&
    (x as HelpContentFile).sections !== null &&
    !Array.isArray((x as HelpContentFile).sections)
  )
}

/** Merge missing section keys from the default seed (no version bump). */
function hydrateMissingSections(file: HelpContentFile): boolean {
  const def = getDefaultHelpContent()
  let changed = false
  for (const key of Object.keys(def.sections)) {
    if (!file.sections[key]) {
      file.sections[key] = JSON.parse(JSON.stringify(def.sections[key])) as HelpSectionRecord
      changed = true
    }
  }
  return changed
}

async function writeHelpFile(file: HelpContentFile): Promise<void> {
  await queueWrite(async () => {
    await safeWrite(HELP_JSON, file)
  })
}

async function load(): Promise<HelpContentFile> {
  const fallback = getDefaultHelpContent()
  const { data: parsed, status } = await safeReadWithStatus<unknown>(HELP_JSON, fallback)
  if (!isValidHelp(parsed)) {
    // Never overwrite immediately after parse/read failure; keep fallback in-memory only.
    if (status === "missing") {
      await writeHelpFile(fallback)
    }
    return fallback
  }
  const file = parsed
  if (hydrateMissingSections(file)) {
    await writeHelpFile(file)
  }
  return file
}

/** Seed used when file missing or corrupt (keeps deploys self-healing). */
export function getDefaultHelpContent(): HelpContentFile {
  return {
    helpVersion: 1,
    sections: {
      wallet: {
        title: {
          en: "Wallet Guide",
          hi: "वॉलेट गाइड",
          gu: "વૉલેટ ગાઇડ",
        },
        items: [
          {
            id: "wallet-overview",
            source: "manual",
            title: {
              en: "Using your wallet",
              hi: "अपने वॉलेट का उपयोग",
              gu: "તમારા વૉલેટનો ઉપયોગ",
            },
            body: {
              en:
                "Star Coins are the in-app currency. You can buy packages (simulated for now — no real payment) and see prices in your profile currency.\n\n" +
                "Your wallet may show separate pools: spendable balance for tips and unlocks, earnings from your content (with a short hold for new creator shares), referral rewards, and locked amounts until they unlock.\n\n" +
                "When you tip or unlock content, coins flow to creators, referrers, and the platform according to the split. After any hold period, creators can build up earnings and request payouts where available.\n\n" +
                "Upgrade to Pro or Elite if you want to unlock referral income when people you invite support creators.",
              hi:
                "स्टार कॉइन ऐप की मुद्रा हैं। आप पैकेज खरीद सकते हैं (अभी अभ्यास — असली भुगतान नहीं) और कीमतें अपनी प्रोफ़ाइल मुद्रा में देख सकते हैं।\n\n" +
                "वॉलेट में अलग-अलग पूल हो सकते हैं: टिप और अनलॉक के लिए खर्च योग्य बैलेंस, आपकी सामग्री से कमाई (नए क्रिएटर हिस्से के लिए छोटा होल्ड), रेफ़रल इनाम, और अनलॉक होने तक लॉक राशि।\n\n" +
                "जब आप टिप या अनलॉक करते हैं, कॉइन क्रिएटर, रेफ़रर और प्लेटफ़ॉर्म में बंटते हैं। होल्ड के बाद क्रिएटर कमाई बढ़ा सकते हैं और जहाँ उपलब्ध हो वहाँ पेआउट माँग सकते हैं।\n\n" +
                "यदि आप चाहते हैं कि आपके आमंत्रित लोग क्रिएटर्स को सपोर्ट करें तो रेफ़रल आय के लिए Pro या Elite में अपग्रेड करें।",
              gu:
                "સ્ટાર કોઇન ઇન-એપ ચલણ છે. તમે પેકેજ ખરીદી શકો છો (હાલ અભ્યાસ — વાસ્તવિક ચુકવણી નહીં) અને કિંમતો પ્રોફાઇલ ચલણમાં જુઓ.\n\n" +
                "વૉલેટમાં અલગ પૂલ હોઈ શકે: ટિપ અને અનલૉક માટે ખર્ચ, તમારી સામગ્રીમાંથી કમાણી (નવા ક્રિએટર હિસ્સા માટે નાનો હોલ્ડ), રેફરલ ઇનામ, અને અનલૉક થાય ત્યાં સુધી લૉક રકમ.\n\n" +
                "જ્યારે તમે ટિપ અથવા અનલૉક કરો છો, કોઇન ક્રિએટર, રેફરર અને પ્લેટફોર્મ વચ્ચે વહેંચાય છે. હોલ્ડ પછી ક્રિએટર કમાણી વધારી શકે છે અને જ્યાં ઉપલબ્ધ હોય ત્યાં પેઆઉટ વિનંતી કરી શકે છે.\n\n" +
                "જો તમે આમંત્રિત લોકો ક્રિએટર્સને સપોર્ટ કરે તો રેફરલ આવક માટે Pro અથવા Elite માં અપગ્રેડ કરો.",
            },
          },
        ],
      },
      live: {
        title: { en: "Live Guide", hi: "लाइव गाइड", gu: "લાઇવ ગાઇડ" },
        items: [
          {
            id: "live-overview",
            source: "manual",
            title: { en: "Going live", hi: "लाइव जाना", gu: "લાઇવ જવું" },
            body: {
              en:
                "Go live to connect with viewers in real time. Before you start, check your internet upload speed, lighting, and audio so the stream stays smooth.\n\n" +
                "Viewers can engage with gifts, tips, and chat. Interactions may use Star Coins from their wallet; support helps creators and can trigger referral rewards when applicable.\n\n" +
                "Follow community guidelines: keep content respectful, avoid harmful or illegal activity, and use age-appropriate streams. Report issues if you see abuse.\n\n" +
                "For best quality, use a stable wired or strong Wi‑Fi connection and close heavy background apps.",
              hi:
                "लाइव जाकर दर्शकों से रीयल टाइम में जुड़ें। शुरू करने से पहले इंटरनेट अपलोड, लाइटिंग और ऑडियो जाँचें ताकि स्ट्रीम स्मूथ रहे।\n\n" +
                "दर्शक गिफ्ट, टिप और चैट से जुड़ सकते हैं। इंटरैक्शन उनके वॉलेट से स्टार कॉइन का उपयोग कर सकते हैं; सपोर्ट क्रिएटर्स की मदद करता है और जहाँ लागू हो रेफ़रल इनाम ट्रिगर हो सकते हैं।\n\n" +
                "कम्युनिटी दिशानिर्देश मानें: सम्मानजनक सामग्री, हानिकारक या गैरकानूनी गतिविधि से बचें, और उम्र के अनुकूल स्ट्रीम। दुरुपयोग दिखे तो रिपोर्ट करें।\n\n" +
                "बेहतर क्वालिटी के लिए स्थिर कनेक्शन और भारी ऐप बंद रखें।",
              gu:
                "લાઇવ જઈને દર્શકો સાથે રીઅલ ટાઇમમાં જોડાઓ. શરૂ કરતા પહેલાં ઇન્ટરનેટ અપલોડ, પ્રકાશ અને ઑડિયો તપાસો.\n\n" +
                "દર્શક ગિફ્ટ, ટિપ અને ચેટથી જોડાઈ શકે. ઇન્ટરેક્શન તેમના વૉલેટમાંથી સ્ટાર કોઇન વાપરી શકે; સપોર્ટ ક્રિએટર્સને મદદ કરે અને જ્યાં લાગુ હોય ત્યાં રેફરલ ઇનામ ટ્રિગર થઈ શકે.\n\n" +
                "કમ્યુનિટી માર્ગદર્શિકા અનુસરો: સન્માનજનક સામગ્રી, હાનિકારક અથવા ગેરકાયદેસર પ્રવૃત્તિથી બચો. દુરુપયોગ દેખાય તો રિપોર્ટ કરો.\n\n" +
                "શ્રેષ્ઠ ગુણવત્તા માટે સ્થિર કનેક્શન અને ભારે એપ બંધ રાખો.",
            },
          },
        ],
      },
      gift: {
        title: {
          en: "Live gifts",
          hi: "लाइव गिफ्ट",
          gu: "લાઇવ ગિફ્ટ્સ",
        },
        items: [],
      },
      referral: {
        title: { en: "Referral Guide", hi: "रेफ़रल गाइड", gu: "રેફરલ ગાઇડ" },
        items: [
          {
            id: "referral-overview",
            source: "manual",
            title: { en: "Referrals", hi: "रेफ़रल", gu: "રેફરલ" },
            body: {
              en:
                "Share your referral link or code so friends join TalentStar through you.\n\n" +
                "When your referrals spend Star Coins on tips and unlocks for creators, you can earn a share of referral rewards — typically after you upgrade to Pro or Elite (free tiers may not earn referral income).\n\n" +
                "Referral earnings may appear in a separate balance from your main spendable coins. Check Settings for your referral status and upgrade options.\n\n" +
                "Be honest when you invite people: no spam, no misleading promises, and respect platform rules.",
              hi:
                "अपना रेफ़रल लिंक या कोड साझा करें ताकि दोस्त आपके ज़रिए TalentStar से जुड़ें।\n\n" +
                "जब आपके रेफ़रल क्रिएटर्स पर स्टार कॉइन खर्च करते हैं, आप रेफ़रल इनाम का हिस्सा कमा सकते हैं — आमतौर पर Pro या Elite अपग्रेड के बाद (फ्री टियर पर रेफ़रल आय न हो सकती है)।\n\n" +
                "रेफ़रल कमाई अलग बैलेंस में दिख सकती है। स्टेटस और अपग्रेड के लिए सेटिंग्स देखें।\n\n" +
                "आमंत्रण में ईमानदार रहें: स्पैम न करें, गलत वादे न दें, और नियम मानें।",
              gu:
                "તમારો રેફરલ લિંક અથવા કોડ શેર કરો જેથી મિત્રો તમારા મારફતે TalentStar જોડાય.\n\n" +
                "જ્યારે તમારા રેફરલ ક્રિએટર્સ પર સ્ટાર કોઇન ખર્ચે, તમે રેફરલ ઇનામનો હિસ્સો કમાઈ શકો છો — સામાન્ય રીતે Pro અથવા Elite પછી (ફ્રી ટિયર પર રેફરલ આવક ન પણ હોય).\n\n" +
                "રેફરલ કમાણી અલગ બેલેન્સમાં દેખાઈ શકે. સ્ટેટસ અને અપગ્રેડ માટે સેટિંગ્સ જુઓ.\n\n" +
                "આમંત્રણમાં પ્રામાણિક રહો: સ્પામ નહીં, ખોટા વચન નહીં, અને નિયમોનું પાલન કરો.",
            },
          },
        ],
      },
      competition: {
        title: { en: "Competition Guide", hi: "प्रतियोगिता गाइड", gu: "સ્પર્ધા ગાઇડ" },
        items: [
          {
            id: "competition-overview",
            source: "manual",
            title: { en: "Competitions", hi: "प्रतियोगिताएँ", gu: "સ્પર્ધાઓ" },
            body: {
              en:
                "Competitions and campaigns let brands and the community spotlight talent. You may see sponsored challenges, leaderboards, or time-bound events.\n\n" +
                "Read each competition’s rules: eligibility, submission format (video, live clip, etc.), deadlines, and how winners are chosen.\n\n" +
                "Submit original work you own or have rights to use. Plagiarism or rule-breaking can lead to disqualification.\n\n" +
                "Rewards may include Star Coins, exposure, or prizes as described in the event — always check the official brief before you enter.",
              hi:
                "प्रतियोगिताएँ और कैंपेन ब्रांड और समुदाय को प्रतिभा दिखाने का मौका देते हैं। स्पॉन्सर्ड चुनौती, लीडरबोर्ड या समयबद्ध इवेंट दिख सकते हैं।\n\n" +
                "हर प्रतियोगिता के नियम पढ़ें: पात्रता, सबमिशन फॉर्मेट, अंतिम तिथि, और विजेता चयन।\n\n" +
                "मूल काम भेजें जिस पर आपका अधिकार हो। कॉपी या नियम तोड़ने पर अयोग्यता हो सकती है।\n\n" +
                "इनाम स्टार कॉइन, एक्सपोज़र या इवेंट में बताए गए पुरस्कार हो सकते हैं — भाग लेने से पहले आधिकारिक ब्रीफ़ देखें।",
              gu:
                "સ્પર્ધાઓ અને કેમ્પેઇન બ્રાન્ડ અને સમુદાયને પ્રતિભા બતાવવા દે છે. સ્પોન્સર્ડ ચેલેન્જ, લીડરબોર્ડ અથવા સમયબદ્ધ ઇવેન્ટ દેખાઈ શકે.\n\n" +
                "દરેક સ્પર્ધાના નિયમ વાંચો: પાત્રતા, સબમિશન ફોર્મેટ, અંતિમ તારીખ, અને વિજેતા પસંદગી.\n\n" +
                "મૂળ કામ મોકલો જેની તમારી પાસે અધિકાર હોય. નકલ અથવા નિયમ ભંગથી અયોગ્યતા થઈ શકે.\n\n" +
                "ઇનામ સ્ટાર કોઇન, એક્સપોઝર અથવા ઇવેન્ટમાં જણાવેલ પુરસ્કાર હોઈ શકે — પ્રવેશ પહેલાં સત્તાવાર બ્રીફ જુઓ.",
            },
          },
        ],
      },
    },
  }
}

function mergeLocales(base: HelpLocales, patch: Partial<HelpLocales>): HelpLocales {
  return {
    en: patch.en ?? base.en,
    hi: patch.hi ?? base.hi,
    gu: patch.gu ?? base.gu,
  }
}

function normalizeItemContent(content: {
  title: HelpLocales | Partial<HelpLocales>
  body: HelpLocales | Partial<HelpLocales>
}): HelpItemRecord {
  const empty: HelpLocales = { en: "", hi: "", gu: "" }
  const title = mergeLocales(empty, { ...(content.title as Partial<HelpLocales>) })
  const body = mergeLocales(empty, { ...(content.body as Partial<HelpLocales>) })
  return {
    id: makeId(),
    title,
    body,
    source: "manual",
  }
}


function bump(file: HelpContentFile): void {
  file.helpVersion = (file.helpVersion ?? 0) + 1
}

/**
 * Resolved section for one language (titles/bodies as plain strings).
 */
export async function getHelp(
  section: string,
  language: string,
): Promise<{
  helpVersion: number
  sectionTitle: string
  items: Array<{ id: string; title: string; body: string }>
}> {
  await syncGiftHelpFromCatalog()
  const file = await load()
  const lang = normalizeLocale(language)
  const sec = file.sections[section]
  if (!sec) {
    return { helpVersion: file.helpVersion, sectionTitle: "", items: [] }
  }
  return {
    helpVersion: file.helpVersion,
    sectionTitle: pickLocale(sec.title, lang),
    items: sec.items.map((it) => ({
      id: it.id,
      title: pickLocale(it.title, lang),
      body: pickLocale(it.body, lang),
    })),
  }
}

export type HelpItemInput = {
  title: HelpLocales | Partial<HelpLocales>
  body: HelpLocales | Partial<HelpLocales>
}

/** Insert a manual item under a section; bumps helpVersion. */
export async function addHelpItem(section: string, content: HelpItemInput): Promise<HelpItemRecord> {
  const file = await load()
  if (!file.sections[section]) {
    file.sections[section] = {
      title: { en: section, hi: section, gu: section },
      items: [],
    }
  }
  const item = normalizeItemContent(content)
  item.source = "manual"
  file.sections[section].items.push(item)
  bump(file)
  await writeHelpFile(file)
  return item
}

/** Update any subset of locales for an item by id; bumps helpVersion when something changes. */
export async function updateHelpItem(
  id: string,
  content: Partial<{ title: Partial<HelpLocales>; body: Partial<HelpLocales> }>,
): Promise<HelpItemRecord | null> {
  const file = await load()
  for (const sec of Object.values(file.sections)) {
    const idx = sec.items.findIndex((i) => i.id === id)
    if (idx === -1) continue
    const cur = sec.items[idx]
    let changed = false
    if (content.title) {
      cur.title = mergeLocales(cur.title, content.title)
      changed = true
    }
    if (content.body) {
      cur.body = mergeLocales(cur.body, content.body)
      changed = true
    }
    if (changed) {
      bump(file)
      await writeHelpFile(file)
    }
    return cur
  }
  return null
}

function giftToHelpItem(g: GiftDef): HelpItemRecord {
  const coins = g.coins.toLocaleString()
  return {
    id: `gift-${g.id}`,
    featureRef: g.id,
    source: "gift-catalog",
    title: {
      en: `${g.emoji} ${g.name}`,
      hi: `${g.emoji} ${g.name}`,
      gu: `${g.emoji} ${g.name}`,
    },
    body: {
      en: `Send this gift during a live stream. Cost: ${coins} Star Coins. Revenue is shared with the creator like other live support.`,
      hi: `लाइव स्ट्रीम के दौरान यह गिफ्ट भेजें। लागत: ${coins} स्टार कॉइन। आय अन्य लाइव सपोर्ट की तरह क्रिएटर के साथ बंटती है।`,
      gu: `લાઇવ સ્ટ્રીમ દરમ્યાન આ ગિફ્ટ મોકલો. ખર્ચ: ${coins} સ્ટાર કોઇન. આવક અન્ય લાઇવ સપોર્ટ જેવી ક્રિએટર સાથે વહેંચાય છે.`,
    },
  }
}

/**
 * Keeps the `gift` section in sync with data/gifts.json — new gift types get entries automatically.
 * Bumps helpVersion when the catalog changes.
 */
export async function syncGiftHelpFromCatalog(): Promise<boolean> {
  let gifts: GiftDef[] = []
  try {
    gifts = await getGifts()
  } catch {
    return false
  }

  const file = await load()
  if (!file.sections.gift) {
    file.sections.gift = {
      title: { en: "Live gifts", hi: "लाइव गिफ्ट", gu: "લાઇવ ગિફ્ટ્સ" },
      items: [],
    }
  }

  const sec = file.sections.gift
  const manual = sec.items.filter((i) => i.source !== "gift-catalog")
  const auto = gifts.map(giftToHelpItem)
  const sameLength = manual.length + auto.length === sec.items.length
  let same =
    sameLength &&
    sec.items.filter((i) => i.source === "gift-catalog").length === auto.length
  if (same) {
    const byId = new Map(sec.items.filter((i) => i.source === "gift-catalog").map((i) => [i.id, i]))
    for (const a of auto) {
      const prev = byId.get(a.id)
      if (!prev || prev.body.en !== a.body.en || prev.title.en !== a.title.en) {
        same = false
        break
      }
    }
  }
  if (same) return false

  sec.items = [...manual, ...auto]
  bump(file)
  await writeHelpFile(file)
  return true
}

export type HelpSectionPayload = {
  key: string
  sectionTitle: string
  items: Array<{ id: string; title: string; body: string }>
}

/** All sections ordered for UI; resolves strings for `language`. */
export async function getAllHelpForLocale(language: string): Promise<{
  helpVersion: number
  sections: HelpSectionPayload[]
}> {
  await syncGiftHelpFromCatalog()
  const file = await load()
  const lang = normalizeLocale(language)
  const keys = new Set(Object.keys(file.sections))
  const ordered: string[] = []
  for (const k of DEFAULT_SECTION_ORDER) {
    if (keys.has(k)) {
      ordered.push(k)
      keys.delete(k)
    }
  }
  for (const k of Array.from(keys).sort()) ordered.push(k)

  const sections: HelpSectionPayload[] = ordered.map((key) => {
    const sec = file.sections[key]
    return {
      key,
      sectionTitle: pickLocale(sec.title, lang),
      items: sec.items.map((it) => ({
        id: it.id,
        title: pickLocale(it.title, lang),
        body: pickLocale(it.body, lang),
      })),
    }
  })

  return { helpVersion: file.helpVersion, sections }
}

export async function getHelpVersion(): Promise<number> {
  await syncGiftHelpFromCatalog()
  const file = await load()
  return file.helpVersion
}

/** Raw file for admin (no gift-catalog sync — avoids mutating while editing). */
export async function getHelpContentFile(): Promise<HelpContentFile> {
  return load()
}

function validateHelpFile(input: unknown): input is HelpContentFile {
  if (!input || typeof input !== "object" || Array.isArray(input)) return false
  const f = input as HelpContentFile
  if (typeof f.sections !== "object" || !f.sections) return false
  for (const sec of Object.values(f.sections)) {
    if (!sec || typeof sec !== "object") return false
    if (!sec.title || typeof sec.title !== "object") return false
    if (!Array.isArray(sec.items)) return false
    for (const it of sec.items) {
      if (!it || typeof it !== "object") return false
      const row = it as HelpItemRecord
      if (typeof row.id !== "string") return false
      if (!row.title || typeof row.title !== "object") return false
      if (!row.body || typeof row.body !== "object") return false
    }
  }
  return true
}

/** Replace help content and bump version (admin publish). */
export async function publishHelpContentFile(file: HelpContentFile): Promise<HelpContentFile> {
  if (!validateHelpFile(file)) {
    throw new Error("Invalid help content shape")
  }
  const current = await load()
  const next: HelpContentFile = {
    ...file,
    helpVersion: (current.helpVersion ?? 0) + 1,
  }
  await writeHelpFile(next)
  return next
}

/**
 * Server-only helper: call from API routes, cron, or migrations when a feature ships.
 * (Writes `data/help-content.json` and bumps `helpVersion`.)
 */
export const registerFeatureHelp = addHelpItem

export { DEFAULT_SECTION_ORDER }

/**
 * TalentStar guidance copy — English, Hindi, Gujarati.
 * Use `t(path, locale)` for server; client uses I18nProvider `t(path)`.
 *
 * **Fallback:** For any string bundle, we use the active locale if non-empty, then English,
 * then the supplied fallback (e.g. the lookup path). Empty strings count as missing.
 * Users can override auto-detected language with the header language control (I18nProvider).
 */

export const LOCALES = ["en", "hi", "gu"] as const
export type Locale = (typeof LOCALES)[number]

export const DEFAULT_LOCALE: Locale = "en"

export const LOCALE_STORAGE_KEY = "talentstar-locale"

/** Nested guidance messages; leaves are { en, hi, gu } */
export const guidanceMessages = {
  walletGuide: {
    title: {
      en: "Wallet",
      hi: "वॉलेट",
      gu: "વૉલેટ",
    },
    buyTitle: {
      en: "Buy Star Coins",
      hi: "स्टार कॉइन खरीदें",
      gu: "સ્ટાર કોઇન ખરીદો",
    },
    buySubtitle: {
      en: "Simulated purchase. No real payment. Prices follow your profile currency.",
      hi: "अभ्यास खरीद — असली भुगतान नहीं। कीमतें आपकी प्रोफ़ाइल मुद्रा के अनुसार हैं।",
      gu: "નકલી ખરીદી — વાસ્તવિક ચુકવણી નહીં. કિંમતો તમારી પ્રોફાઇલ ચલણ મુજબ.",
    },
    orBuyCoins: {
      en: "Or buy coins",
      hi: "या कॉइन खरीदें",
      gu: "અથવા કોઇન ખરીદો",
    },
    currentBalance: {
      en: "Current balance:",
      hi: "वर्तमान बैलेंस:",
      gu: "હાલનું બેલેન્સ:",
    },
    coinsLabel: {
      en: "coins",
      hi: "कॉइन",
      gu: "કોઇન",
    },
    upgradeEarnTitle: {
      en: "Upgrade to earn",
      hi: "कमाने के लिए अपग्रेड करें",
      gu: "કમાવા અપગ્રેડ કરો",
    },
    upgradeEarnBody: {
      en: "Unlock referral income when people you invite tip creators.",
      hi: "जिन लोगों को आप आमंत्रित करते हैं, जब वे क्रिएटर्स को टिप दें तो रेफ़रल कमाई अनलॉक करें।",
      gu: "જે લોકોને તમે આમંત્રિત કરો છો તેઓ ક્રિએટર્સને ટિપ આપે ત્યારે રેફરલ આવક અનલૉક કરો.",
    },
    upgradeLink: {
      en: "Upgrade to Pro or Elite →",
      hi: "Pro या Elite में अपग्रेड →",
      gu: "Pro અથવા Elite માં અપગ્રેડ →",
    },
    closeAria: {
      en: "Close",
      hi: "बंद करें",
      gu: "બંધ કરો",
    },
    walletBalanceAria: {
      en: "Wallet balance",
      hi: "वॉलेट बैलेंस",
      gu: "વૉલેટ બેલેન્સ",
    },
    starCoinsTitle: {
      en: "Star Coins",
      hi: "स्टार कॉइन",
      gu: "સ્ટાર કોઇન",
    },
    loadingPackages: {
      en: "Loading packages…",
      hi: "पैकेज लोड हो रहे हैं…",
      gu: "પેકેજ લોડ થઈ રહ્યા છે…",
    },
  },
  economyGuide: {
    flowTitle: {
      en: "How money moves",
      hi: "पैसा कैसे चलता है",
      gu: "પૈસો કેવી રીતે ફરે છે",
    },
    flowBody: {
      en: "You buy coins → spend on tips & unlocks → split to creator (hold), referrer, and platform → after the hold, creator earnings unlock → you can request payout.",
      hi: "आप कॉइन खरीदते हैं → टिप और अनलॉक पर खर्च → क्रिएटर (होल्ड), रेफ़रर और प्लेटफ़ॉर्म में बंटवारा → होल्ड के बाद क्रिएटर की कमाई अनलॉक → पेआउट अनुरोध।",
      gu: "તમે કોઇન ખરીદો છો → ટિપ અને અનલૉક પર ખર્ચ → ક્રિએટર (હોલ્ડ), રેફરર અને પ્લેટફોર્મમાં વહેંચાણ → હોલ્ડ પછી ક્રિએટરની કમાણી અનલૉક → પેઆઉટ વિનંતી.",
    },
  },
  language: {
    label: {
      en: "Language",
      hi: "भाषा",
      gu: "ભાષા",
    },
  },
  helpCenter: {
    pageTitle: {
      en: "Help & Guidance",
      hi: "सहायता और मार्गदर्शन",
      gu: "મદદ અને માર્ગદર્શન",
    },
    pageSubtitle: {
      en: "Learn how TalentStar works — wallet, live, referrals, and competitions.",
      hi: "TalentStar कैसे काम करता है — वॉलेट, लाइव, रेफ़रल और प्रतियोगिताएँ।",
      gu: "TalentStar કેવી રીતે કામ કરે છે — વૉલેટ, લાઇવ, રેફરલ અને સ્પર્ધાઓ.",
    },
    searchPlaceholder: {
      en: "Search guides…",
      hi: "गाइड खोजें…",
      gu: "ગાઇડ શોધો…",
    },
    noResults: {
      en: "No guides match your search. Try different words.",
      hi: "आपकी खोज से कोई गाइड मेल नहीं खाती। दूसरे शब्द आज़माएँ।",
      gu: "તમારી શોધ સાથે કોઈ ગાઇડ મેળ ખાતી નથી. બીજા શબ્દો અજમાવો.",
    },
    settingsLinkTitle: {
      en: "Help & Guidance Center",
      hi: "सहायता और मार्गदर्शन केंद्र",
      gu: "મદદ અને માર્ગદર્શન કેન્દ્ર",
    },
    settingsLinkSubtitle: {
      en: "Wallet, live, referrals, competitions",
      hi: "वॉलेट, लाइव, रेफ़रल, प्रतियोगिताएँ",
      gu: "વૉલેટ, લાઇવ, રેફરલ, સ્પર્ધાઓ",
    },
    backToSettings: {
      en: "← Settings",
      hi: "← सेटिंग्स",
      gu: "← સેટિંગ્સ",
    },
    sections: {
      wallet: {
        title: {
          en: "Wallet Guide",
          hi: "वॉलेट गाइड",
          gu: "વૉલેટ ગાઇડ",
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
      live: {
        title: {
          en: "Live Guide",
          hi: "लाइव गाइड",
          gu: "લાઇવ ગાઇડ",
        },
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
      referral: {
        title: {
          en: "Referral Guide",
          hi: "रेफ़रल गाइड",
          gu: "રેફરલ ગાઇડ",
        },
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
      competition: {
        title: {
          en: "Competition Guide",
          hi: "प्रतियोगिता गाइड",
          gu: "સ્પર્ધા ગાઇડ",
        },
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
    },
  },
  onboarding: {
    firstTipHeadline: {
      en: "You supported a creator ⭐",
      hi: "आपने एक क्रिएटर को सपोर्ट किया ⭐",
      gu: "તમે એક ક્રિએટરને સપોર્ટ કર્યું ⭐",
    },
    walletTooltip: {
      en: "Use coins to support talent",
      hi: "प्रतिभा को सपोर्ट करने के लिए कॉइन का उपयोग करें",
      gu: "પ્રતિભાને સપોર્ટ કરવા કોઇન વાપરો",
    },
    gotIt: {
      en: "Got it",
      hi: "ठीक है",
      gu: "સમજાયું",
    },
    tipDefaultHeadline: {
      en: "You sent love!",
      hi: "आपने प्यार भेजा!",
      gu: "તમે પ્રેમ મોકલ્યો!",
    },
    tipDefaultSub: {
      en: "Creators appreciate your support",
      hi: "क्रिएटर्स आपके सहयोग की सराहना करते हैं",
      gu: "ક્રિએટર્સ તમારા સપોર્ટની પ્રશંસા કરે છે",
    },
    firstTipSub: {
      en: "Creators appreciate your support",
      hi: "क्रिएटर्स आपके सहयोग की सराहना करते हैं",
      gu: "ક્રિએટર્સ તમારા સપોર્ટની પ્રશંસા કરે છે",
    },
  },
  contextualHelp: {
    walletOpen: {
      title: {
        en: "Your wallet",
        hi: "आपका वॉलेट",
        gu: "તમારું વૉલેટ",
      },
      body: {
        en:
          "Buy Star Coins (simulated), check your balance, and use coins for tips, unlocks, and live gifts. Open Help anytime from Settings → Help & Guidance.",
        hi:
          "स्टार कॉइन खरीदें (अभ्यास), बैलेंस देखें, और टिप, अनलॉक व लाइव गिफ्ट के लिए कॉइन का उपयोग करें। सेटिंग्स → सहायता से कभी भी मदद खोलें।",
        gu:
          "સ્ટાર કોઇન ખરીદો (અભ્યાસ), બેલેન્સ જુઓ, અને ટિપ, અનલૉક અને લાઇવ ગિફ્ટ માટે કોઇન વાપરો. સેટિંગ્સ → મદદમાંથી કોઈપણ સમયે મદદ ખોલો.",
      },
    },
    liveJoin: {
      title: {
        en: "You’re watching live",
        hi: "आप लाइव देख रहे हैं",
        gu: "તમે લાઇવ જોઈ રહ્યા છો",
      },
      body: {
        en:
          "Use chat respectfully, send gifts or tips with Star Coins, and follow community guidelines. Quality depends on your connection.",
        hi:
          "चैट का सम्मानजनक उपयोग करें, स्टार कॉइन से गिफ्ट या टिप भेजें, और नियम मानें। क्वालिटी आपके कनेक्शन पर निर्भर है।",
        gu:
          "ચેટનો સન્માનજનક ઉપયોગ કરો, સ્ટાર કોઇનથી ગિફ્ટ અથવા ટિપ મોકલો, અને નિયમોનું પાલન કરો. ગુણવત્તા તમારા કનેક્શન પર આધારિત છે.",
      },
    },
    tipSend: {
      title: {
        en: "Thanks for supporting",
        hi: "सपोर्ट के लिए धन्यवाद",
        gu: "સપોર્ટ માટે આભાર",
      },
      body: {
        en:
          "Tips split between the creator, platform, and sometimes a referrer. You can review how money moves in Help → Wallet Guide.",
        hi:
          "टिप क्रिएटर, प्लेटफ़ॉर्म और कभी-कभी रेफ़रर में बंटती है। सहायता → वॉलेट गाइड में धन प्रवाह देखें।",
        gu:
          "ટિપ ક્રિએટર, પ્લેટફોર્મ અને ક્યારેક રેફરર વચ્ચે વહેંચાય છે. મદદ → વૉલેટ ગાઇડમાં પૈસાનો પ્રવાહ જુઓ.",
      },
    },
  },
} as const

type MessageLeaf = Record<Locale, string>

function getLeaf(obj: unknown, path: string[]): MessageLeaf | null {
  let cur: unknown = obj
  for (const p of path) {
    if (cur === null || cur === undefined || typeof cur !== "object") return null
    cur = (cur as Record<string, unknown>)[p]
  }
  if (!cur || typeof cur !== "object") return null
  const o = cur as Record<string, unknown>
  if (typeof o.en === "string") {
    return {
      en: o.en,
      hi: typeof o.hi === "string" ? o.hi : "",
      gu: typeof o.gu === "string" ? o.gu : "",
    }
  }
  if (LOCALES.every((l) => typeof o[l] === "string")) {
    return o as MessageLeaf
  }
  return null
}

/**
 * Pick a single string from a per-locale bundle: active locale if non-empty, else English, else fallback.
 */
export function resolveLocalizedString(
  bundle: Partial<Record<Locale, string>> | undefined,
  locale: Locale,
  fallback: string = "",
): string {
  const loc = normalizeLocale(locale)
  if (!bundle || typeof bundle !== "object") return fallback
  const primary = bundle[loc]
  if (typeof primary === "string" && primary.trim() !== "") return primary
  const en = bundle.en
  if (typeof en === "string" && en.trim() !== "") return en
  return fallback
}

/**
 * Resolve a dot path (e.g. `walletGuide.title`) to a string for the locale.
 * Falls back to English when hi/gu missing or blank, then to the path itself.
 */
export function t(path: string, locale: Locale): string {
  const parts = path.split(".").filter(Boolean)
  const leaf = getLeaf(guidanceMessages, parts)
  if (!leaf) return path
  const loc = normalizeLocale(locale)
  return resolveLocalizedString(leaf, loc, path)
}

export function normalizeLocale(raw: unknown): Locale {
  const s = String(raw ?? "")
    .trim()
    .toLowerCase()
    .slice(0, 5)
  if (s.startsWith("hi")) return "hi"
  if (s.startsWith("gu")) return "gu"
  if (s.startsWith("en")) return "en"
  return DEFAULT_LOCALE
}

/** Parse Accept-Language header (first supported match). */
export function localeFromAcceptLanguage(header: string | null): Locale {
  if (!header || !header.trim()) return DEFAULT_LOCALE
  const parts = header.split(",").map((p) => p.trim().split(";")[0]?.toLowerCase() ?? "")
  for (const p of parts) {
    if (!p) continue
    const base = p.split("-")[0] ?? p
    const n = normalizeLocale(base)
    if (n !== DEFAULT_LOCALE || base === "en") return n
  }
  return DEFAULT_LOCALE
}

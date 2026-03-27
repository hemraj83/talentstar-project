import type { IconType } from "react-icons"
import {
  FaChartLine,
  FaCrown,
  FaFire,
  FaHome,
  FaLayerGroup,
  FaVideo,
  FaTrophy,
  FaUser,
  FaCog,
  FaBroadcastTower,
  FaBook,
  FaFilm,
  FaShieldAlt,
  FaMagic,
  FaUsers,
  FaBolt,
  FaBookmark,
  FaWallet,
} from "react-icons/fa"

export type NavItem = {
  href: string
  label: string
  icon: IconType
}

/** Engagement-first primary rail (viewer + creator discovery). */
export const primaryNav: NavItem[] = [
  { href: "/", label: "Home", icon: FaHome },
  { href: "/subscriptions", label: "Subscriptions", icon: FaBookmark },
  { href: "/shorts", label: "Shorts", icon: FaFilm },
  { href: "/live", label: "Live", icon: FaBroadcastTower },
  { href: "/battle", label: "Battles", icon: FaBolt },
  { href: "/competitions", label: "Competitions", icon: FaTrophy },
  { href: "/limitless-leaderboard", label: "Limitless", icon: FaFire },
  { href: "/ai", label: "AI Talent", icon: FaMagic },
  { href: "/categories", label: "Categories", icon: FaLayerGroup },
  { href: "/trending", label: "Trending", icon: FaChartLine },
  { href: "/teams", label: "Teams", icon: FaUsers },
  { href: "/academy", label: "Academy", icon: FaBook },
]

/** Mobile bottom bar (five slots). Analytics stays on desktop left sidebar. */
export const mobileBottomNav: NavItem[] = [
  { href: "/", label: "Home", icon: FaHome },
  { href: "/shorts", label: "Shorts", icon: FaFilm },
  { href: "/trending", label: "Trending", icon: FaChartLine },
  { href: "/limitless-leaderboard", label: "Limitless", icon: FaFire },
  { href: "/categories", label: "Categories", icon: FaLayerGroup },
]

export const secondaryNav: NavItem[] = [
  { href: "/studio", label: "Creator Studio", icon: FaCrown },
  { href: "/wallet", label: "Wallet", icon: FaWallet },
  { href: "/dashboard", label: "Dashboard", icon: FaChartLine },
  { href: "/upload", label: "Upload", icon: FaVideo },
  { href: "/profile/talentkid", label: "Profile", icon: FaUser },
  { href: "/settings", label: "Settings", icon: FaCog },
  { href: "/parent/dashboard", label: "Guardian", icon: FaShieldAlt },
  { href: "/analytics", label: "Analytics", icon: FaChartLine },
]


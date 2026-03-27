"use client"

import { memo, useCallback } from "react"

const TABS = [
  { id: "forYou", label: "For You" },
  { id: "following", label: "Following" },
  { id: "live", label: "Live" },
  { id: "shorts", label: "Shorts" },
  { id: "trending", label: "Trending" },
] as const

type TabId = (typeof TABS)[number]["id"]

type Props = {
  activeTab: TabId
  onChange: (tab: TabId) => void
}

function TopTabsBarInner({ activeTab, onChange }: Props) {
  const handleClick = useCallback(
    (tabId: TabId) => {
      onChange(tabId)
    },
    [onChange],
  )

  return (
    <div className="flex items-center gap-1 border-b border-white/[0.08]">
      {TABS.map((tab) => {
        const isActive = activeTab === tab.id
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => handleClick(tab.id)}
            className={`
              relative shrink-0 px-4 py-3 text-sm font-medium transition-all duration-200
              focus-visible:ring-2 focus-visible:ring-violet-400/50 focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--ts-bg)]
              ${isActive
                ? "text-white"
                : "text-white/60 hover:text-white/85"
              }
            `}
          >
            {tab.label}
            {isActive && (
              <span
                className="absolute inset-x-0 bottom-0 h-0.5 bg-gradient-to-r from-violet-500 to-purple-500"
                aria-hidden
              />
            )}
          </button>
        )
      })}
    </div>
  )
}

export default memo(TopTabsBarInner)
export type { TabId }

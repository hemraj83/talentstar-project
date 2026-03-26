"use client"

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
} from "recharts"
import type { VideoAnalytics, CategoryAnalytics } from "@/lib/analytics"
import { formatCount } from "@/lib/format"

const CHART_COLORS = {
  primary: "#ec4899",
  accent: "#a855f7",
  success: "#22c55e",
  warning: "#f59e0b",
}

export function TopVideosBarChart({ videos }: { videos: VideoAnalytics[] }) {
  const data = videos.slice(0, 8).map((v) => ({
    name: v.title.length > 25 ? v.title.slice(0, 25) + "…" : v.title,
    views: v.totalViews,
    likes: v.likes,
    shares: v.shares,
  }))

  return (
    <ResponsiveContainer width="100%" height={280}>
      <BarChart data={data} layout="vertical" margin={{ left: 8, right: 8 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
        <XAxis type="number" tickFormatter={(v) => formatCount(v)} stroke="#a1a1aa" />
        <YAxis type="category" dataKey="name" width={120} stroke="#a1a1aa" tick={{ fontSize: 11 }} />
        <Tooltip
          contentStyle={{
            background: "#18181b",
            border: "1px solid rgba(255,255,255,0.1)",
            borderRadius: "12px",
          }}
          formatter={(value: unknown) => [formatCount(Number(value ?? 0)), ""]}
          labelFormatter={(label) => label}
        />
        <Bar dataKey="views" fill={CHART_COLORS.primary} radius={[0, 4, 4, 0]} />
      </BarChart>
    </ResponsiveContainer>
  )
}

export function CategoryViewsBarChart({ categories }: { categories: CategoryAnalytics[] }) {
  const data = categories.map((c) => ({
    name: c.category.length > 12 ? c.category.slice(0, 12) + "…" : c.category,
    views: c.totalViews,
    likes: c.totalLikes,
  }))

  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart data={data} margin={{ left: 8, right: 8 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
        <XAxis dataKey="name" stroke="#a1a1aa" tick={{ fontSize: 11 }} />
        <YAxis tickFormatter={(v) => formatCount(v)} stroke="#a1a1aa" />
        <Tooltip
          contentStyle={{
            background: "#18181b",
            border: "1px solid rgba(255,255,255,0.1)",
            borderRadius: "12px",
          }}
          formatter={(value: unknown) => [formatCount(Number(value ?? 0)), ""]}
        />
        <Bar dataKey="views" fill={CHART_COLORS.accent} radius={[4, 4, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  )
}

export function CompletionVsSkipLineChart({ videos }: { videos: VideoAnalytics[] }) {
  const data = videos.slice(0, 10).map((v) => ({
    name: v.title.length > 18 ? v.title.slice(0, 18) + "…" : v.title,
    completion: v.completionRate,
    skip: v.skipRate,
  }))

  return (
    <ResponsiveContainer width="100%" height={240}>
      <LineChart data={data} margin={{ left: 8, right: 8 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
        <XAxis dataKey="name" stroke="#a1a1aa" tick={{ fontSize: 10 }} />
        <YAxis tickFormatter={(v) => `${v}%`} stroke="#a1a1aa" domain={[0, 100]} />
        <Tooltip
          contentStyle={{
            background: "#18181b",
            border: "1px solid rgba(255,255,255,0.1)",
            borderRadius: "12px",
          }}
          formatter={(value: unknown) => [`${Number(value ?? 0)}%`, ""]}
        />
        <Line
          type="monotone"
          dataKey="completion"
          stroke={CHART_COLORS.success}
          strokeWidth={2}
          dot={{ fill: CHART_COLORS.success, r: 4 }}
          name="Completion %"
        />
        <Line
          type="monotone"
          dataKey="skip"
          stroke={CHART_COLORS.warning}
          strokeWidth={2}
          dot={{ fill: CHART_COLORS.warning, r: 4 }}
          name="Skip %"
        />
      </LineChart>
    </ResponsiveContainer>
  )
}

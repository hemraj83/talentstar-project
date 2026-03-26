"use client"

import { useId } from "react"

type Props = { className?: string }

const S = 40
const cx = S / 2
const cy = S / 2
const R = S * 0.42
const r = S * 0.18
const starPoints: [number, number][] = []
for (let i = 0; i < 10; i++) {
  const rad = (i * Math.PI) / 5 - Math.PI / 2
  const radius = i % 2 === 0 ? R : r
  starPoints.push([cx + radius * Math.cos(rad), cy + radius * Math.sin(rad)])
}
const starPath = starPoints.map(([x, y], i) => `${i === 0 ? "M" : "L"} ${x} ${y}`).join(" ") + " Z"
const playSize = S * 0.2
const playPath = `M ${cx - playSize * 0.4} ${cy - playSize} L ${cx - playSize * 0.4} ${cy + playSize} L ${cx + playSize * 0.8} ${cy} Z`

export default function PlayStar({ className = "" }: Props) {
  const id = useId().replace(/:/g, "")
  const goldId = `playstar-gold-${id}`
  const glowId = `playstar-glow-${id}`
  return (
    <svg
      className={className}
      width="100%"
      height="100%"
      viewBox={`0 0 ${S} ${S}`}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden
    >
      <defs>
        <linearGradient id={goldId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFD700" />
          <stop offset="30%" stopColor="#FFC300" />
          <stop offset="60%" stopColor="#FFA500" />
          <stop offset="100%" stopColor="#FF8C00" />
        </linearGradient>
        <filter id={glowId} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="1.5" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <g filter={`url(#${glowId})`}>
        <path d={starPath} fill={`url(#${goldId})`} stroke="rgba(255,255,255,0.15)" strokeWidth="0.5" />
        <path d={playPath} fill="#0a0a0a" />
      </g>
    </svg>
  )
}

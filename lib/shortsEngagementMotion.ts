import type { Transition } from "framer-motion"

/** Sub-50ms perceived press — high stiffness, tight damping */
export const instantTapSpring: Transition = {
  type: "spring",
  stiffness: 980,
  damping: 42,
  mass: 0.09,
}

/** Default rail — responsive snap */
export const railTapSpring: Transition = {
  type: "spring",
  stiffness: 720,
  damping: 38,
  mass: 0.18,
}

/** Like — more weight / slightly softer settle (hierarchy) */
export const likeTapSpring: Transition = {
  type: "spring",
  stiffness: 620,
  damping: 28,
  mass: 0.22,
}

/** Share / comment rail — lighter, quicker exit */
export const lightTapSpring: Transition = {
  type: "spring",
  stiffness: 820,
  damping: 44,
  mass: 0.14,
}

/** Like / save icon bump — strong overshoot (GPU scale only) */
export const likeBumpTransition: Transition = {
  duration: 0.44,
  times: [0, 0.24, 1],
  ease: [
    [0.22, 0.08, 0.22, 1],
    [0.32, 1.28, 0.58, 1],
  ],
}

/** Default rail bump */
export const railBumpTransition: Transition = {
  duration: 0.38,
  times: [0, 0.26, 1],
  ease: [
    [0.25, 0.1, 0.25, 1],
    [0.34, 1.2, 0.64, 1],
  ],
}

/** Lighter bump for save / non-like */
export const lightBumpTransition: Transition = {
  duration: 0.32,
  times: [0, 0.28, 1],
  ease: [
    [0.25, 0.1, 0.25, 1],
    [0.36, 1.1, 0.64, 1],
  ],
}

/** Comments sheet — softer, more “room” */
export const sheetSpringImmersive: Transition = {
  type: "spring",
  stiffness: 480,
  damping: 42,
  mass: 0.88,
}

/** Share sheet — faster, lighter */
export const sheetSpringLight: Transition = {
  type: "spring",
  stiffness: 640,
  damping: 40,
  mass: 0.62,
}

/** Default sheet */
export const sheetSpring: Transition = {
  type: "spring",
  stiffness: 540,
  damping: 40,
  mass: 0.78,
}

export const backdropFade: Transition = {
  duration: 0.2,
  ease: [0.22, 1, 0.36, 1],
}

export const backdropImmersive: Transition = {
  duration: 0.24,
  ease: [0.2, 0.92, 0.22, 1],
}

export const backdropLight: Transition = {
  duration: 0.14,
  ease: [0.22, 1, 0.36, 1],
}

/** Comment row / small control taps — gentle */
export const commentTapSpring: Transition = {
  type: "spring",
  stiffness: 520,
  damping: 34,
  mass: 0.22,
}

/** Double-tap heart — softer main spring; ripples use delay in component */
export const heartBurstTransitions = {
  container: { duration: 0.06, ease: [0.22, 1, 0.36, 1] } satisfies Transition,
  ripple: {
    duration: 0.52,
    ease: [0.22, 1, 0.36, 1],
  } satisfies Transition,
  heartScale: {
    type: "spring",
    stiffness: 380,
    damping: 16,
    mass: 0.42,
  } satisfies Transition,
} as const

/** Deterministic “random” from burst id — no extra React state */
export function heartBurstJitter(burstId: number) {
  const a = Math.sin(burstId * 12.9898) * 43758.5453
  const r1 = a - Math.floor(a)
  const b = Math.sin(burstId * 78.233 + 1.7) * 23421.1421
  const r2 = b - Math.floor(b)
  const c = Math.sin(burstId * 39.719 + 3.1) * 9912.771
  const r3 = c - Math.floor(c)
  return {
    x: (r1 - 0.5) * 18,
    y: (r2 - 0.5) * 14,
    scaleMul: 0.94 + r3 * 0.12,
    rippleDelay: 0.038 + r1 * 0.055,
    innerRippleDelay: 0.052 + r2 * 0.048,
    fadeDelay: 0.2 + r1 * 0.075,
    rippleDurationMul: 0.92 + r2 * 0.14,
  }
}

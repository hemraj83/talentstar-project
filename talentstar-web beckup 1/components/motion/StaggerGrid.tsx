"use client"

import {
  Children,
  isValidElement,
  type ReactNode,
} from "react"
import {
  LayoutGroup,
  motion,
  useReducedMotion,
} from "framer-motion"

const childVariants = {
  hidden: { opacity: 0, y: 22 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.42, ease: [0.22, 1, 0.36, 1] as const },
  },
}

/**
 * Scroll-triggered fade + slide-up with staggered children.
 * Optional LayoutGroup for smoother reflow when grid contents change.
 */
export default function StaggerGrid({
  children,
  className,
  stagger = 0.1,
  layoutGroupId,
  layoutChildren = true,
  shrinkWrap = false,
}: {
  children: ReactNode
  className?: string
  stagger?: number
  /** When set, wraps in LayoutGroup for shared layout animations */
  layoutGroupId?: string
  /** Set false for horizontal rails where layout animation can fight scroll */
  layoutChildren?: boolean
  /** Horizontal rails: prevent flex items from shrinking */
  shrinkWrap?: boolean
}) {
  const reduce = useReducedMotion()
  const staggerChildren = reduce ? 0 : stagger
  const useLayout = layoutChildren && !reduce

  const grid = (
    <motion.div
      className={className}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, margin: "-48px 0px" }}
      variants={{
        hidden: {},
        show: {
          transition: { staggerChildren, delayChildren: reduce ? 0 : 0.04 },
        },
      }}
    >
      {Children.map(children, (child, i) =>
        isValidElement(child) ? (
          <motion.div
            key={child.key ?? i}
            layout={useLayout}
            variants={childVariants}
            className={shrinkWrap ? "min-w-0 shrink-0" : "min-w-0"}
          >
            {child}
          </motion.div>
        ) : (
          child
        ),
      )}
    </motion.div>
  )

  if (layoutGroupId) {
    return <LayoutGroup id={layoutGroupId}>{grid}</LayoutGroup>
  }
  return grid
}

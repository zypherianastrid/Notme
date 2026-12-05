import { createElement, type ReactNode } from "react";
import { MotionConfig, type Transition, type Variants } from "framer-motion";

// [OPTIMASI-#1] Hapus seluruh efek bounce/spring overshoot; gunakan kurva bezier cepat & presisi.
export const NOTME_EASE = [0.22, 1, 0.36, 1] as const;

export const NOTME_TRANSITIONS = {
  fast: { duration: 0.14, ease: NOTME_EASE } satisfies Transition,
  normal: { duration: 0.18, ease: NOTME_EASE } satisfies Transition,
  panel: { duration: 0.2, ease: NOTME_EASE } satisfies Transition,
  slow: { duration: 0.24, ease: NOTME_EASE } satisfies Transition,
} as const;

// Dipertahankan sebagai alias kompatibilitas mundur tanpa efek pantul (type: "tween")
export const NOTME_SPRINGS = {
  snappy: NOTME_TRANSITIONS.fast,
  gentle: NOTME_TRANSITIONS.normal,
  sidebar: NOTME_TRANSITIONS.panel,
} as const;

export const fadeOverlayVariants: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: NOTME_TRANSITIONS.fast },
  exit: { opacity: 0, transition: NOTME_TRANSITIONS.fast },
};

export const modalVariants: Variants = {
  hidden: { opacity: 0.96, y: 4 },
  visible: {
    opacity: 1,
    y: 0,
    transition: NOTME_TRANSITIONS.fast,
  },
  exit: {
    opacity: 0,
    y: 4,
    transition: NOTME_TRANSITIONS.fast,
  },
};

export const popoverVariants: Variants = {
  hidden: { opacity: 0.96, y: -3 },
  visible: {
    opacity: 1,
    y: 0,
    transition: NOTME_TRANSITIONS.fast,
  },
  exit: {
    opacity: 0,
    y: -2,
    transition: NOTME_TRANSITIONS.fast,
  },
};

export const pageTransitionVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: NOTME_TRANSITIONS.normal,
  },
  exit: {
    opacity: 0,
    transition: NOTME_TRANSITIONS.fast,
  },
};

export const collapseVariants: Variants = {
  collapsed: { opacity: 0, height: 0 },
  expanded: {
    opacity: 1,
    height: "auto",
    transition: NOTME_TRANSITIONS.normal,
  },
};

export function NotmeMotionProvider({ children }: { children: ReactNode }) {
  return createElement(MotionConfig, { reducedMotion: "user" }, children);
}

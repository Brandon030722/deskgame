import type { Transition, Variants } from 'framer-motion';

/**
 * OJO-Design-Skills Motion Physics System
 * 4 physical spring archetypes derived from tactile boardgame materials
 * (walnut wood, faceted gemstones, brass compass & lifeboat rigging).
 */
export const OJO_SPRING = {
  /** Magnet snap / latch — buttons, gem chips, DLC toggles, PIN digits */
  click: {
    type: 'spring',
    stiffness: 380,
    damping: 16,
    mass: 0.8,
  } satisfies Transition,

  /** Pneumatic drawer / book pull — extracting game boxes, room drawer, seat swap */
  slide: {
    type: 'spring',
    stiffness: 270,
    damping: 24,
    mass: 1.0,
  } satisfies Transition,

  /** Heavy object landing — strongholds, ready stamps, modal confirmations */
  thunk: {
    type: 'spring',
    stiffness: 440,
    damping: 18,
    mass: 1.1,
  } satisfies Transition,

  /** Atmospheric transition — shelf to table spatial continuity */
  flow: {
    type: 'spring',
    stiffness: 170,
    damping: 30,
    mass: 1.15,
  } satisfies Transition,
} as const;

/** Staggered shelf box entrance (capped at <= 6 items, 35ms delay) */
export const shelfContainerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.045,
      delayChildren: 0.04,
    },
  },
};

export const shelfBoxVariants: Variants = {
  hidden: { opacity: 0, y: 18, scale: 0.97 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: OJO_SPRING.slide,
  },
};

export const modalRevealVariants: Variants = {
  hidden: { opacity: 0, y: 18, scale: 0.96 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: OJO_SPRING.click,
  },
  exit: {
    opacity: 0,
    y: 12,
    scale: 0.97,
    transition: { duration: 0.16, ease: 'easeIn' },
  },
};

export const errorShakeAnimation = {
  x: [0, -7, 7, -5, 5, -2, 0],
  transition: { duration: 0.36, ease: 'easeOut' as const },
};

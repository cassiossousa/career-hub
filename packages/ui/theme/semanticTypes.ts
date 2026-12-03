// Semantic color role contracts - the layer components actually consume.
// Every value is resolved from primitives (or an explicitly curated literal)
// and verified for WCAG contrast by apps/job-tracker/src/app/theme.spec.ts.
// Dark mode is a separately designed ramp set, not an inversion of light.

interface SemanticStatus {
  /** Text-safe color on surface backgrounds (>= 4.5:1). */
  fg: string;
  /** Subtle tinted surface for alerts/accents. */
  bg: string;
  /** Filled/solid color for chips and contained actions. */
  solid: string;
  /** One tonal step lighter than solid (MUI palette.light). */
  light: string;
  /** One tonal step darker than solid (MUI palette.dark). */
  dark: string;
  /** Label color on top of solid (>= 4.5:1). */
  onSolid: string;
}

export interface SemanticColors {
  surfaces: {
    /** App background behind everything. */
    canvas: string;
    /** Primary content surface (cards, paper). */
    surface: string;
    /** One elevation step above surface. */
    raised: string;
    /** Recessed/inset fill. */
    subtle: string;
    /** Highest layer - menus, dialogs, popovers. */
    overlay: string;
  };
  text: {
    primary: string;
    secondary: string;
    disabled: string;
    onAccent: string;
  };
  border: {
    /** Decorative hairlines only - may sit below 3:1. */
    subtle: string;
    /** Functional boundaries (inputs, cards, accordions) - >= 3:1. */
    default: string;
    /** Hover/active boundary state. */
    strong: string;
  };
  accent: {
    default: string;
    hover: string;
    pressed: string;
    subtle: string;
    onAccent: string;
  };
  secondaryAccent: {
    default: string;
    hover: string;
    pressed: string;
    subtle: string;
    onAccent: string;
  };
  status: {
    success: SemanticStatus;
    warning: SemanticStatus;
    error: SemanticStatus;
    info: SemanticStatus;
  };
  action: {
    hover: string;
    selected: string;
    focus: string;
    active: string;
    disabled: string;
    disabledBackground: string;
  };
}

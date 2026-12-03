import type {
  CSSInterpolation,
  Theme,
  ThemeOptions,
} from '@mui/material/styles';
import { alpha } from '@mui/material/styles';
import {
  CHIP_COLOR_NAMES,
  CHIP_TINT_ALPHA,
  type ChipColorName,
  darkChipLabelColors,
  lightChipLabelColors,
} from './tokens';

// Chips get a soft tonal treatment in BOTH modes (Primer/Linear-style):
// a translucent tint of the palette color behind a high-contrast label,
// plus a hairline ring (filled) or tinted border (outlined). Label colors
// are chosen for WCAG AA over the composited tint — verified by
// apps/job-tracker/src/app/theme.spec.ts.
function chipTintColor(theme: Theme, color: ChipColorName): string {
  return color === 'default'
    ? theme.palette.text.secondary
    : theme.palette[color].main;
}

function chipLabelColor(theme: Theme, color: ChipColorName): string {
  const labels =
    theme.palette.mode === 'dark' ? darkChipLabelColors : lightChipLabelColors;
  return labels[color];
}

interface ChipModeAlphas {
  tint: number;
  hover: number;
  ring: number;
  border: number;
  borderHover: number;
  subtleBg: number;
}

const CHIP_MODE_ALPHAS: Record<'light' | 'dark', ChipModeAlphas> = {
  light: {
    tint: CHIP_TINT_ALPHA.light,
    hover: 0.2,
    ring: 0.28,
    border: 0.45,
    borderHover: 0.7,
    subtleBg: 0.06,
  },
  dark: {
    tint: CHIP_TINT_ALPHA.dark,
    hover: 0.22,
    ring: 0.35,
    border: 0.5,
    borderHover: 0.8,
    subtleBg: 0.08,
  },
};

function filledChipStyles(
  theme: Theme,
  color: ChipColorName,
  a: ChipModeAlphas,
): CSSInterpolation {
  const tint = chipTintColor(theme, color);
  return {
    color: chipLabelColor(theme, color),
    backgroundColor: alpha(tint, a.tint),
    boxShadow: `inset 0 0 0 1px ${alpha(tint, a.ring)}`,
    '&:hover': { backgroundColor: alpha(tint, a.hover) },
    '&.Mui-disabled': { opacity: theme.palette.action.disabledOpacity },
  };
}

function outlinedChipStyles(
  theme: Theme,
  color: ChipColorName,
  a: ChipModeAlphas,
): CSSInterpolation {
  const tint = chipTintColor(theme, color);
  return {
    color: chipLabelColor(theme, color),
    borderColor: alpha(tint, a.border),
    '&:hover': {
      borderColor: alpha(tint, a.borderHover),
      backgroundColor: alpha(tint, a.subtleBg),
    },
  };
}

function chipOverrides(theme: Theme): CSSInterpolation {
  const isDark = theme.palette.mode === 'dark';
  const a = CHIP_MODE_ALPHAS[isDark ? 'dark' : 'light'];

  const styles: Record<string, CSSInterpolation> = {};
  for (const color of CHIP_COLOR_NAMES) {
    const cls = color.charAt(0).toUpperCase() + color.slice(1);
    styles[`&.MuiChip-filled.MuiChip-color${cls}`] = filledChipStyles(
      theme,
      color,
      a,
    );
    styles[`&.MuiChip-outlined.MuiChip-color${cls}`] = outlinedChipStyles(
      theme,
      color,
      a,
    );
  }
  return styles;
}

export const brandedComponents: ThemeOptions['components'] = {
  MuiCssBaseline: {
    styleOverrides: {
      '@media (prefers-reduced-motion: reduce)': {
        '*, *::before, *::after': {
          animationDuration: '0.01ms !important',
          animationIterationCount: '1 !important',
          transitionDuration: '0.01ms !important',
          scrollBehavior: 'auto !important',
        },
      },
    },
  },
  MuiChip: {
    styleOverrides: {
      root: ({ theme }) => chipOverrides(theme),
    },
  },
  MuiOutlinedInput: {
    styleOverrides: {
      root: ({ theme }) => ({
        // Border colors come from the semantic border roles via palette.divider
        // (>= 3:1 in both modes) — never MUI's faint default outline.
        '& .MuiOutlinedInput-notchedOutline': {
          borderColor: theme.palette.divider,
        },
        '&:hover .MuiOutlinedInput-notchedOutline': {
          borderColor: theme.palette.text.secondary,
        },
        '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
          borderColor: theme.palette.primary.main,
          borderWidth: 1,
        },
      }),
    },
  },
  MuiAccordion: {
    styleOverrides: {
      root: ({ theme }) => ({
        // Full containment: a bordered box instead of MUI's floating Paper +
        // top hairline, which read as "only a top border" when divider was faint.
        border: `1px solid ${theme.palette.divider}`,
        // Accordions render as separated cards (Stack gap), not a joined
        // list — every corner rounds, not just first-top/last-bottom.
        borderRadius: theme.shape.borderRadius,
        // The ::before hairline and the expanded-state 16px margins fight the
        // parent Stack's rhythm — borders + stack spacing own separation now.
        '&::before': { display: 'none' },
        // MUI adds margin '16px 0' when expanded; the bottom half doubles the
        // parent Stack's gap. Keep the top (Stack/MUI agree on 16px) and drop
        // only the extra bottom so rhythm stays uniform collapsed or open.
        '&.MuiAccordion-expanded, &.Mui-expanded': { marginBottom: 0 },
      }),
    },
  },
  MuiCard: {
    styleOverrides: {
      root: ({ theme }) => ({
        border: `1px solid ${theme.palette.divider}`,
        borderRadius:
          typeof theme.shape.borderRadius === 'number'
            ? theme.shape.borderRadius * 1.5
            : `calc(${theme.shape.borderRadius} * 1.5)`,
      }),
    },
  },
};

import {
  brand,
  error as errorRamp,
  info as infoRamp,
  success as successRamp,
  violet,
  warning as warningRamp,
} from './primitives';
import type { SemanticColors } from './semanticTypes';

const neutralLight = {
  50: '#f8fafc',
  100: '#f1f5f9',
  200: '#e2e8f0',
  300: '#cbd5e1',
  400: '#94a3b8',
  500: '#64748b',
  600: '#475569',
  700: '#334155',
  800: '#1e293b',
  900: '#0f172a',
  950: '#020617',
} as const;

const PAPER = '#ffffff';

export const lightSemantic: SemanticColors = {
  surfaces: {
    canvas: neutralLight[50],
    surface: PAPER,
    raised: PAPER,
    subtle: neutralLight[100],
    overlay: neutralLight[200],
  },
  text: {
    primary: neutralLight[900],
    secondary: neutralLight[600],
    disabled: neutralLight[400],
    onAccent: PAPER,
  },
  border: {
    subtle: neutralLight[200],
    // ~4.8:1 on white - inputs/cards need a clearly visible boundary,
    // not a hairline that reads as missing.
    default: neutralLight[500],
    strong: neutralLight[600],
  },
  accent: {
    default: brand[600],
    hover: brand[700],
    pressed: brand[800],
    subtle: brand[50],
    onAccent: PAPER,
  },
  secondaryAccent: {
    default: violet[600],
    hover: violet[700],
    pressed: violet[800],
    subtle: violet[50],
    onAccent: PAPER,
  },
  status: {
    success: {
      fg: successRamp[700],
      bg: '#e9f6ee',
      solid: successRamp[700],
      light: successRamp[600],
      dark: successRamp[800],
      onSolid: PAPER,
    },
    warning: {
      fg: warningRamp[700],
      bg: '#fdf3e3',
      solid: warningRamp[700],
      light: warningRamp[600],
      dark: warningRamp[800],
      onSolid: PAPER,
    },
    error: {
      fg: errorRamp[600],
      bg: '#fdecec',
      solid: errorRamp[600],
      light: errorRamp[500],
      dark: errorRamp[800],
      onSolid: PAPER,
    },
    info: {
      fg: infoRamp[700],
      bg: '#e3f2fa',
      solid: infoRamp[700],
      light: infoRamp[600],
      dark: infoRamp[800],
      onSolid: PAPER,
    },
  },
  action: {
    hover: 'rgba(15, 23, 42, 0.06)',
    selected: 'rgba(15, 23, 42, 0.1)',
    focus: 'rgba(79, 70, 229, 0.16)',
    active: 'rgba(15, 23, 42, 0.12)',
    disabled: 'rgba(15, 23, 42, 0.38)',
    disabledBackground: 'rgba(15, 23, 42, 0.1)',
  },
};

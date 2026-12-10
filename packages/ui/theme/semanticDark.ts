import {
  brand,
  error as errorRamp,
  info as infoRamp,
  success as successRamp,
  violet,
  warning as warningRamp,
} from './primitives';
import type { SemanticColors } from './semanticTypes';

// Blue-tinted dark ramp - evolves the previous #0b1120/#111a2e surfaces into
// a proper layer ladder (canvas -> paper -> raised -> overlay).
const neutralDark = {
  50: '#0b1120',
  100: '#111a2e',
  200: '#1a2547',
  300: '#24314f',
  400: '#33436b',
  500: '#475569',
  600: '#5d7099',
  700: '#7c8aa5',
  800: '#9aa7c7',
  900: '#cbd5e1',
  950: '#e6ebf5',
} as const;

const INK_ON_BRIGHT = 'rgba(0, 0, 0, 0.87)';

export const darkSemantic: SemanticColors = {
  surfaces: {
    canvas: neutralDark[50],
    surface: neutralDark[100],
    raised: neutralDark[200],
    subtle: neutralDark[50],
    overlay: neutralDark[300],
  },
  text: {
    primary: neutralDark[950],
    secondary: neutralDark[800],
    disabled: neutralDark[600],
    onAccent: INK_ON_BRIGHT,
  },
  border: {
    subtle: neutralDark[400],
    // One step lighter than the dark surface ladder - borders carry
    // separation on dark, so default must read clearly, not as a hairline.
    default: neutralDark[700],
    strong: neutralDark[800],
  },
  accent: {
    default: brand[400],
    hover: brand[300],
    pressed: brand[500],
    subtle: brand[900],
    onAccent: INK_ON_BRIGHT,
  },
  secondaryAccent: {
    default: violet[400],
    hover: violet[300],
    pressed: violet[500],
    subtle: violet[900],
    onAccent: INK_ON_BRIGHT,
  },
  status: {
    success: {
      fg: successRamp[400],
      bg: '#14261c',
      solid: successRamp[400],
      light: successRamp[300],
      dark: successRamp[500],
      onSolid: INK_ON_BRIGHT,
    },
    warning: {
      fg: warningRamp[400],
      bg: '#2b2413',
      solid: warningRamp[400],
      light: warningRamp[300],
      dark: warningRamp[500],
      onSolid: INK_ON_BRIGHT,
    },
    error: {
      fg: errorRamp[400],
      bg: '#2e1618',
      solid: errorRamp[400],
      light: errorRamp[300],
      dark: errorRamp[500],
      onSolid: INK_ON_BRIGHT,
    },
    info: {
      fg: infoRamp[400],
      bg: '#12293a',
      solid: infoRamp[400],
      light: infoRamp[300],
      dark: infoRamp[500],
      onSolid: INK_ON_BRIGHT,
    },
  },
  action: {
    hover: 'rgba(230, 235, 245, 0.08)',
    selected: 'rgba(230, 235, 245, 0.14)',
    focus: 'rgba(129, 140, 248, 0.2)',
    active: 'rgba(230, 235, 245, 0.16)',
    disabled: 'rgba(230, 235, 245, 0.38)',
    disabledBackground: 'rgba(230, 235, 245, 0.12)',
  },
};

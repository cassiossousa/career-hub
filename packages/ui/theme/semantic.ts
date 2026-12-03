import type { ThemeMode } from './mode';
import { darkSemantic } from './semanticDark';
import { lightSemantic } from './semanticLight';
import type { SemanticColors } from './semanticTypes';

export function semanticColors(mode: ThemeMode): SemanticColors {
  return mode === 'dark' ? darkSemantic : lightSemantic;
}

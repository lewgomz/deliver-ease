export { useColors, useThemeStore } from '../stores/themeStore';
export type { AppColors } from '../stores/themeStore';
export * from './tokens';

import { useColors } from '../stores/themeStore';
import * as tokens from './tokens';

export function useTheme() {
  const colors = useColors();
  return {
    colors,
    spacing: tokens.spacing,
    radius: tokens.radius,
    shadow: tokens.shadow,
    typography: tokens.typography,
    iconSize: tokens.iconSize,
    buttonHeight: tokens.buttonHeight,
    cardPadding: tokens.cardPadding,
    touchTarget: tokens.touchTarget,
  };
}

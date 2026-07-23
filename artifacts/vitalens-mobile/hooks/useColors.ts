import colors from '@/constants/colors';
import { useTheme } from '@/context/ThemeContext';

/**
 * Returns the design tokens for the current color scheme.
 * Respects the user's explicit theme preference (light/dark/system)
 * set via ThemeContext and saved to /api/settings.
 */
export function useColors() {
  const { resolvedScheme } = useTheme();
  const palette = resolvedScheme === 'dark' ? colors.dark : colors.light;
  return { ...palette, radius: colors.radius };
}

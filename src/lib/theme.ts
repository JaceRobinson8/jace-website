export type Theme = 'day' | 'night';

/** Where the visitor's choice is kept in their browser. */
export const THEME_KEY = 'jace-website-theme';

/** Use the visitor's saved choice if there is a valid one, otherwise their device's setting. */
export function resolveTheme(saved: string | null | undefined, deviceIsDark: boolean): Theme {
  if (saved === 'day' || saved === 'night') return saved;
  return deviceIsDark ? 'night' : 'day';
}

export function otherTheme(theme: Theme): Theme {
  return theme === 'day' ? 'night' : 'day';
}

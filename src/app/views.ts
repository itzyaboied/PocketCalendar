export const APP_VIEWS = [
  'calendar',
  'import',
  'backup',
  'classes',
  'settings',
] as const;

export type AppView = (typeof APP_VIEWS)[number];

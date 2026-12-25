export type Page =
  | 'home'
  | 'calendar'
  | 'activities'
  | 'explorer'
  | 'more'
  | 'develop'
  | 'missions'
  | 'ai'
  | 'memory'
  | 'inner'
  | 'stories'
  | 'reports'
  | 'astronomy'
  | 'settings';

export const MAIN_TABS = ['home', 'calendar', 'activities', 'explorer', 'more'] as const;

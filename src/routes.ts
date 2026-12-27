export type Page =
  | 'home'
  | 'calendar'
  | 'activities'
  | 'more'
  | 'develop'
  | 'missions'
  | 'ai'
  | 'memory'
  | 'inner'
  | 'stories'
  | 'reports'
  | 'support'
  | 'astronomy'
  | 'settings';

export const MAIN_TABS = ['home', 'calendar', 'activities', 'inner', 'more'] as const;

export const APP_VERSION = '2.1.16';
// The public channel version is injected by the owner-preview build workflow.
// Keep the legacy public baseline for already-installed builds that predate this split.
export const APP_STABLE_VERSION = import.meta.env.VITE_STABLE_VERSION || '2.1.2';

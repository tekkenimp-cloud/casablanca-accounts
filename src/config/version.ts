export const APP_VERSION = '1.0.0';

export const GITHUB_REPO_OWNER =
  (import.meta.env.VITE_GITHUB_OWNER as string | undefined)?.trim() || 'tekkenimp-cloud';
export const GITHUB_REPO_NAME =
  (import.meta.env.VITE_GITHUB_REPO as string | undefined)?.trim() || 'casablanca-accounts';

export const DEFAULT_RESTAURANT_NAME = 'كازا بلانكا';
export const DEFAULT_CURRENCY = 'د.ل';

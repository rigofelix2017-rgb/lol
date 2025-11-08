// Cookie utility functions
export const BETA_NOTICE_COOKIE = "beta_notice_acknowledged";
export const EPILEPSY_WARNING_COOKIE = "epilepsy_warning_acknowledged";
export const COOKIE_MAX_AGE = 60 * 60 * 24 * 365; // 1 year

/**
 * Get a cookie value by name
 */
export function getCookie(name: string): string | null {
  const cookies = document.cookie.split(';');
  for (const cookie of cookies) {
    const [cookieName, cookieValue] = cookie.trim().split('=');
    if (cookieName === name) {
      return cookieValue;
    }
  }
  return null;
}

/**
 * Set a cookie with name, value, and optional max age
 */
export function setCookie(name: string, value: string, maxAge: number = COOKIE_MAX_AGE): void {
  document.cookie = `${name}=${value}; path=/; max-age=${maxAge}`;
}

/**
 * Check if a boolean cookie is set to true
 */
export function isCookieTrue(name: string): boolean {
  return getCookie(name) === 'true';
}

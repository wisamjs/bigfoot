/** Where the extension keeps its settings: chrome.storage.local, so the access token stays on this device. */

export const DEFAULTS = {
  token: "",
  apiUrl: "https://bigfoot-api.vercel.app",
  appUrl: "https://bigfoot.wisamzaghal.com",
};

/** Every access token Bigfoot makes: bigfoot_ then 43 URL-safe characters (api/app/auth.py). */
export const TOKEN_PATTERN = /^bigfoot_[A-Za-z0-9_-]{43}$/;

export async function loadSettings() {
  const stored = await chrome.storage.local.get(Object.keys(DEFAULTS));
  return { ...DEFAULTS, ...Object.fromEntries(Object.entries(stored).filter(([, v]) => v)) };
}

export function saveSettings(values) {
  return chrome.storage.local.set(values);
}

/** An origin pattern for chrome.permissions, e.g. https://bigfoot-api.vercel.app/* */
export function originPattern(url) {
  const { protocol, hostname } = new URL(url);
  return `${protocol}//${hostname}/*`;
}

export function trimSlash(url) {
  return url.trim().replace(/\/+$/, "");
}

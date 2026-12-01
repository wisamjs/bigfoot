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

/** The hosts a local API can be on, over http: the manifest's optional host permissions are these and no others. */
export const LOCAL_API_HOSTS = ["localhost", "127.0.0.1"];

/**
 * Which API an http(s) address is: Bigfoot's own ("bigfoot"), which the manifest grants; one on this
 * computer ("local"), which asks for its optional permission; or one the extension can't reach (null).
 */
export function apiKind(url) {
  const { protocol, hostname, origin } = new URL(url);
  if (origin === new URL(DEFAULTS.apiUrl).origin) return "bigfoot";
  return protocol === "http:" && LOCAL_API_HOSTS.includes(hostname) ? "local" : null;
}

/** An origin pattern for chrome.permissions, e.g. https://bigfoot-api.vercel.app/* */
export function originPattern(url) {
  const { protocol, hostname } = new URL(url);
  return `${protocol}//${hostname}/*`;
}

export function trimSlash(url) {
  return url.trim().replace(/\/+$/, "");
}

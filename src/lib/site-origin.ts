/**
 * Browser only. Stories get production's address instead (sb.mock in .storybook/preview.tsx), so
 * their pictures don't carry the test server's port, which differs between checkouts.
 */
export function siteOrigin(): string {
  return window.location.origin;
}

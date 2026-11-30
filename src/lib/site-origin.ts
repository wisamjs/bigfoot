/**
 * The address this page was opened at, such as `https://bigfoot.wisamzaghal.com`: links a job seeker
 * copies to send someone, as a share link, start with it. Call it in the browser only. Stories get
 * production's address instead (sb.mock in .storybook/preview.tsx), so their pictures don't carry
 * the test server's port, which differs between checkouts.
 */
export function siteOrigin(): string {
  return window.location.origin;
}

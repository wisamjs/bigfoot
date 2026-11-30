import { expect } from "vitest";
import { application, interview } from "@/test/applications";

// Strings that try to run script when shown or followed: raw tags, an event handler that breaks
// out of an attribute, and URLs whose scheme runs code. Tests type them into forms and render
// them in every display, then check they show as text and never become elements or links.

export const XSS_TEXT = [
  "<script>window.__xss = true</script>",
  '<img src=x onerror="window.__xss = true">',
  '"><svg onload="window.__xss = true">',
  "'); window.__xss = true; //",
  '<iframe src="javascript:window.__xss = true"></iframe>',
] as const;

/* eslint-disable no-script-url -- these are the attacks the tests check are refused. */
export const XSS_URLS = [
  "javascript:window.__xss = true",
  "JaVaScRiPt:window.__xss = true",
  " javascript:window.__xss = true",
  "data:text/html,<script>window.__xss = true</script>",
  "vbscript:alert(1)",
] as const;
/* eslint-enable no-script-url */

/**
 * Elements a payload would create if it were parsed as HTML instead of shown as text. The page's own
 * Bigfoot art (src/components/shared/illustrations/illustrations.tsx: an empty alt and a bigfoot- file) isn't one.
 */
export const INJECTED_ELEMENTS = 'script, img:not([alt=""][src*="bigfoot-"]), svg[onload], iframe, [onerror], [onload]';

declare global {
  interface Window {
    /** Set by a payload that ran. */
    __xss?: boolean;
  }
}

/** Forgets a payload that ran in an earlier test: `beforeEach(forgetXss)`. */
export function forgetXss() {
  delete window.__xss;
}

/** Checks no payload became an element or ran. */
export function expectNothingInjected() {
  expect(document.body.querySelectorAll(INJECTED_ELEMENTS)).toHaveLength(0);
  expect(window.__xss).toBeUndefined();
}

/** The date the XSS tests run at: the poisoned application's interview, on the 20th, is upcoming. */
export const XSS_NOW = new Date(2026, 10, 2, 9, 0);

/** An application with `payload` in every text field, a `url` Posting link and an interview on 20 November 2026. */
export function poisoned(payload: string, url: string) {
  const upcoming = interview("i1", {
    application_id: "x",
    at: new Date(2026, 10, 20, 10, 0).toISOString(),
    completed: false,
    how_it_went: payload,
  });
  return application("x", {
    company: payload,
    title: payload,
    salary: payload,
    posting_url: url,
    is_waiting: false,
    interviews: [upcoming],
  });
}

/** Each text payload paired with a Posting link payload, for `describe.each`. */
export const XSS_PAIRS = XSS_TEXT.map((payload, n) => [payload, XSS_URLS[n]] as const);

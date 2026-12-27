// Every page route, signed out and signed in, for npm run smoke, a11y, and capture; pages.test.ts
// fails when a page.tsx has no entry for either state. page-path.mjs fills a dynamic route, and
// e2e/browser.mts's enterState runs a state's steps: a click on the first shown match, or a fill.
/**
 * The text that says `page` has loaded for `state`: an empty state's own `expect`, as the page's may
 * need applications; else `loaded`, a Demo page's text once the browser has read its data, or `expect`.
 */
export function loadedText(page, state) {
  return state?.applications === "none" && state.steps.length === 0 ? state.expect : (page.loaded ?? page.expect);
}

const DEMO_BANNER = "This is the Demo.";

/**
 * A Demo page (docs/adr/0015), signed out and signed in: a job seeker signed in sees the same Demo.
 * Its made-up data has fixed ids (src/lib/demo-data.ts), so a dynamic route takes `params`.
 */
function demoPages({ path, loaded, params, states }) {
  return [
    { path, signedIn: false, expect: DEMO_BANNER, loaded, params, states },
    { path, signedIn: true, expect: DEMO_BANNER, loaded, params },
  ];
}

/** Every Demo page. */
const DEMO_PAGES = [
  { path: "/demo", signedIn: false, redirect: "/demo/home" },
  { path: "/demo", signedIn: true, redirect: "/demo/home" },
  ...demoPages({
    path: "/demo/home",
    loaded: "View all interviews",
    states: [
      {
        name: "reset-demo-confirmation",
        steps: [{ click: 'aside[aria-label="Demo"] button', text: "Reset Demo" }],
        expect: "Reset the Demo?",
      },
      // The avatar's menu on a laptop, the header's three-line menu on a phone.
      {
        name: "demo-account-menu",
        steps: [{ click: ':is(header, [data-slot="sidebar"]) button[aria-expanded]:not([aria-label="Add"])' }],
        expect: "Leave the Demo",
      },
    ],
  }),
  ...demoPages({ path: "/demo/applications", loaded: "Larchmont Labs" }),
  { path: "/demo/applications/new", signedIn: false, redirect: "/demo/applications" },
  { path: "/demo/applications/new", signedIn: true, redirect: "/demo/applications" },
  ...demoPages({ path: "/demo/applications/[id]", params: { id: "demo-application-01" }, loaded: "Senior Frontend Engineer" }),
  ...demoPages({
    path: "/demo/applications/[id]/interviews/[interviewId]",
    params: { id: "demo-application-01", interviewId: "demo-application-01-i2" },
    loaded: "Build an autocomplete with debounced search",
  }),
  ...demoPages({ path: "/demo/postings", loaded: "Alderbrook Studio" }),
  ...demoPages({ path: "/demo/postings/[id]", params: { id: "demo-posting-1" }, loaded: "Alderbrook Studio" }),
  ...demoPages({ path: "/demo/interviews", loaded: "Larchmont Labs" }),
  ...demoPages({ path: "/demo/interviews/new", loaded: "Choose an application" }),
  ...demoPages({ path: "/demo/reports", loaded: "Past your usual wait" }),
  { path: "/demo/reports", signedIn: false, query: "tab=progress", expect: DEMO_BANNER, loaded: "How far your applications get" },
  { path: "/demo/reports", signedIn: false, query: "tab=improve", expect: DEMO_BANNER, loaded: "Questions you keep getting" },
  ...demoPages({
    path: "/demo/account",
    loaded: "robin@example.com",
    states: [
      {
        name: "demo-token-created",
        steps: [
          { fill: 'input[name="name"]', value: "Laptop script" },
          { click: "button", text: "Create access token" },
        ],
        expect: "Copy your access token now",
      },
    ],
  }),
  ...demoPages({ path: "/demo/account/journey-preview", loaded: "This is what your viewers see." }),
  ...demoPages({
    path: "/demo/journey/[id]",
    params: { id: "demoFamily" },
    loaded: "Robin shared a job search with you",
    states: [
      {
        name: "demo-share-link-journey",
        steps: [
          { fill: 'input[name="passcode"]', value: "maple-syrup-trail" },
          { click: 'button[type="submit"]', text: "See Robin" },
        ],
        expect: "Where things stand",
      },
    ],
  }),
];

/**
 * Opens Add application as a job seeker does: the sidebar's "+ Add", then its menu's Add
 * application, from 1024 px; under it, the header's floating +, then its drawer's. Cards
 * and page headings have no adds of their own.
 */
const OPEN_ADD_APPLICATION = [
  { click: ':is(header, [data-slot="sidebar"]) button[aria-label="Add"]' },
  { click: '[role="menuitem"], [role="dialog"] a', text: "Add application" },
];

export const PAGES = [
  { path: "/", signedIn: false, expect: "Find your Bigfoot" },
  { path: "/", signedIn: true, redirect: "/home" },
  { path: "/sign-in", signedIn: false, expect: "Continue with Google" },
  { path: "/sign-in", signedIn: true, redirect: "/home" },
  { path: "/sign-up", signedIn: false, expect: "Continue with Google" },
  { path: "/sign-up", signedIn: true, redirect: "/home" },
  { path: "/privacy", signedIn: false, expect: "Privacy Policy" },
  { path: "/privacy", signedIn: true, expect: "Privacy Policy" },
  { path: "/terms", signedIn: false, expect: "Terms of Service" },
  { path: "/terms", signedIn: true, expect: "Terms of Service" },
  { path: "/accessibility", signedIn: false, expect: "Report a barrier" },
  { path: "/accessibility", signedIn: true, expect: "Report a barrier" },
  { path: "/home", signedIn: false, redirect: "/sign-in" },
  {
    path: "/home",
    signedIn: true,
    holdsApplications: true,
    // In the loaded page, not the skeleton: the interviews card's link to the interviews page,
    // which the skeleton holds the place of.
    expect: "View all interviews",
    states: [
      // No applications: Bigfoot and a way to add the first, in place of the cards.
      { name: "no-applications", applications: "none", steps: [], expect: "Your search starts here" },
      // The sidebar's account menu on a laptop, the header's three-line menu on a phone: whichever is shown.
      {
        name: "header-menu",
        steps: [{ click: ':is(header, [data-slot="sidebar"]) button[aria-expanded]:not([aria-label="Add"])' }],
        expect: "Sign out",
      },
    ],
  },
  // The interviews page: Coming up, or Completed (`?show=completed`), beside the calendar.
  { path: "/interviews", signedIn: false, redirect: "/sign-in" },
  {
    path: "/interviews",
    signedIn: true,
    holdsApplications: true,
    // In the loaded page, not the skeleton: the Show switch's first choice, sent by the server. The
    // skeleton has the heading and the switch's label.
    expect: "Coming up",
    states: [
      { name: "interviews-completed", steps: [{ click: 'button[role="radio"]', text: "Completed" }], expect: "Completed" },
      { name: "interviews-none", applications: "none", steps: [], expect: "All quiet in the woods" },
    ],
  },
  // Reports, in three tabs: Now, the default; Progress (`?tab=progress`), with the period in
  // `?period=`; and Improve (`?tab=improve`).
  { path: "/reports", signedIn: false, redirect: "/sign-in" },
  {
    path: "/reports",
    signedIn: true,
    holdsApplications: true,
    // In the loaded page, not the skeleton: the tabs. The cards wait for the browser's today.
    expect: "Progress",
    states: [
      {
        name: "reports-tables",
        steps: [{ click: "button", text: "Show these reports as tables" }],
        expect: "Show these reports as charts",
      },
      { name: "reports-none", applications: "none", steps: [], expect: "Nothing to report yet" },
    ],
  },
  {
    path: "/reports",
    query: "tab=progress",
    signedIn: true,
    holdsApplications: true,
    // In the loaded page, not the skeleton: Progress's line under the heading. The cards wait for
    // the browser's today.
    expect: "How your search is going",
    states: [
      {
        name: "reports-progress-tables",
        steps: [{ click: "button", text: "Show these reports as tables" }],
        expect: "Show these reports as charts",
      },
    ],
  },
  {
    path: "/reports",
    query: "tab=improve",
    signedIn: true,
    holdsApplications: true,
    // In the loaded page, not the skeleton: Improve's line under the heading.
    expect: "where to aim",
  },
  // The postings list: newest first, each with Mark applied, which asks when.
  { path: "/postings", signedIn: false, redirect: "/sign-in" },
  {
    path: "/postings",
    signedIn: true,
    holdsApplications: true,
    // In the loaded page, not the skeleton: a posting's row.
    expect: "Senior Frontend Engineer",
    states: [
      { name: "postings-none", applications: "none", steps: [], expect: "Postings you save show up here." },
      {
        name: "postings-mark-applied",
        steps: [{ click: "main button", text: "Mark applied" }],
        expect: "When did you apply?",
      },
      // Save posting in the heading opens Add application with Save posting as its brand button.
      {
        name: "postings-save-posting",
        steps: [{ click: "main a", text: "Save posting" }],
        expect: "From Ashby or Greenhouse",
      },
    ],
  },
  { path: "/postings/[id]", signedIn: false, params: { id: "unknown" }, redirect: "/sign-in" },
  {
    // A posting's page: "← Postings", its details, Mark applied, and ⋯ with Delete posting.
    path: "/postings/[id]",
    signedIn: true,
    posting: "Ramp",
    expect: "Reveal",
    states: [
      { name: "posting-mark-applied", steps: [{ click: "main button", text: "Mark applied" }], expect: "When did you apply?" },
      {
        name: "posting-delete-confirmation",
        steps: [{ click: 'button[aria-label^="More actions"]' }, { click: '[role="menuitem"]', text: "Delete posting" }],
        expect: "will be deleted",
      },
    ],
  },
  // An application's id at a posting's address opens the application's page, and the other way round.
  { path: "/postings/[id]", signedIn: true, application: "Datadog", redirect: true },
  { path: "/applications/[id]", signedIn: true, posting: "Plaid", redirect: true },
  // A deleted posting, a malformed id and another job seeker's posting look the same.
  { path: "/postings/[id]", signedIn: true, params: { id: "not-a-posting" }, expect: "Posting not found" },
  // The applications list: filtered by progress (`?progress=`) and sorted (`?sort=`).
  { path: "/applications", signedIn: false, redirect: "/sign-in" },
  {
    path: "/applications",
    signedIn: true,
    holdsApplications: true,
    // In the loaded page, not the skeleton: the line under the table pointing to the Closed filter. The
    // skeleton has the heading and the filter's label.
    expect: "Pick Closed to see",
    states: [
      { name: "applications-sorted-by-location", steps: [{ click: "button", text: "Location" }], expect: "Remote" },
      // The wide-screen toggle group: states open at a laptop's width, so the phone's filter menu is
      // checked by its stories instead (applications-page.stories.tsx, FilterMenuMobile).
      { name: "applications-filtered", steps: [{ click: 'button[role="radio"]', text: "Closed" }], expect: "Showing 2 Closed" },
      { name: "applications-none", applications: "none", steps: [], expect: "Your search starts here" },
      // Add application opens over the list, from the sidebar's + Add menu: a
      // dialog at a laptop's width; the phone's sheet is checked by its stories
      // (add-application-dialog.stories.tsx).
      { name: "add-application", steps: [...OPEN_ADD_APPLICATION], expect: "From Ashby or Greenhouse" },
      {
        // A careers page that only carries `?gh_jid=` isn't a link Bigfoot reads: the API says so
        // without fetching anything, and the error takes the link's hint's place.
        name: "add-application-link-error",
        steps: [
          ...OPEN_ADD_APPLICATION,
          { fill: 'input[id$="-posting_url"]', value: "https://www.dundermifflin.com/careers/?gh_jid=4012345678" },
          { click: 'button[type="submit"]', text: "Add application" },
        ],
        expect: "Bigfoot can only read Ashby and Greenhouse postings.",
      },
      {
        // A company of only spaces is blank once trimmed: the form names the error beside the field
        // and announces it, before anything is sent.
        name: "add-application-error",
        steps: [
          ...OPEN_ADD_APPLICATION,
          { fill: 'input[id$="-company"]', value: "   " },
          { fill: 'input[id$="-title"]', value: "Frontend Engineer" },
          { click: 'button[type="submit"]', text: "Add application" },
        ],
        expect: "Enter the company.",
      },
      // Adding an application and saving a posting are left out for now: on a cold CI shard their
      // toasts failed to show at random.
      {
        // Closing with a detail typed asks first, in the dialog: Keep editing / Discard. The
        // backdrop closes both the dialog and a phone's sheet, which has no Close button.
        name: "add-application-unsaved",
        steps: [
          ...OPEN_ADD_APPLICATION,
          { fill: 'input[id$="-company"]', value: "Acme" },
          // Its corner, which the dialog doesn't cover.
          { click: '[data-slot$="-overlay"]', position: { x: 8, y: 8 } },
        ],
        expect: "You have unsaved changes.",
      },
    ],
  },
  { path: "/applications", query: "progress=waiting", signedIn: true, holdsApplications: true, expect: "Showing" },
  // A dynamic route's entry fills its [id]: `application` is the company of one of the
  // applications from scripts/dev-applications.mjs, `params` the value itself (scripts/page-path.mjs).
  { path: "/applications/[id]", signedIn: false, params: { id: "unknown" }, redirect: "/sign-in" },
  {
    path: "/applications/[id]",
    signedIn: true,
    application: "Datadog",
    expect: "Open interview",
    states: [
      {
        name: "details-editing",
        steps: [{ click: 'button[aria-label="Edit details"]' }],
        expect: "Stays hidden while you edit",
      },
      { name: "salary-revealed", steps: [{ click: "button", text: "Reveal" }], expect: "Hide" },
      // Datadog's Technical is still ahead, so the Close dialog also asks what became of it.
      {
        name: "close-dialog",
        steps: [{ click: "button", text: "Close…" }],
        expect: "What became of these interviews?",
      },
      // ⋯ holds Delete application, and on a phone Close… too. Close…, the wide-screen button, is
      // checked by its story (application-editor.stories.tsx, Close).
      {
        name: "more-menu",
        steps: [{ click: 'button[aria-label^="More actions"]' }],
        expect: "Delete application",
      },
      {
        name: "delete-confirmation",
        steps: [{ click: 'button[aria-label^="More actions"]' }, { click: '[role="menuitem"]', text: "Delete application" }],
        expect: "This can’t be undone",
      },
      // Add interview from the application's page: for Datadog, with no Application field.
      {
        name: "add-interview-for-application",
        steps: [{ click: "main a", text: "Add interview" }],
        expect: "Datadog · Software Engineer",
      },
    ],
  },
  // A Closed application: its outcome card with the outcome note and a takeaway, and Ended in
  // Details, whose fields add the closed date and outcome note.
  {
    path: "/applications/[id]",
    signedIn: true,
    application: "Vercel",
    expect: "They went with an internal candidate.",
    states: [
      {
        name: "closed-details-editing",
        steps: [{ click: 'button[aria-label="Edit details"]' }],
        expect: "Outcome note",
      },
    ],
  },
  // An application with no interviews yet: Bigfoot and a first Add interview.
  { path: "/applications/[id]", signedIn: true, application: "Stripe", expect: "No interviews yet" },
  {
    // A deleted application, a malformed id and another job seeker's application look the same.
    // The page streams inside Suspense, so the response is 200 with the not-found page and a
    // noindex tag, not a 404 status.
    path: "/applications/[id]",
    signedIn: true,
    params: { id: "not-an-application" },
    expect: "Application not found",
  },
  {
    path: "/applications/[id]/interviews/[interviewId]",
    signedIn: false,
    params: { id: "unknown", interviewId: "unknown" },
    redirect: "/sign-in",
  },
  {
    // A Cancelled interview: its grey badge, and Edit details' Cancelled switch, on.
    path: "/applications/[id]/interviews/[interviewId]",
    signedIn: true,
    application: "Plaid",
    interview: "Technical",
    expect: "Closed · Withdrawn",
    states: [{ name: "cancelled-editing", steps: [{ click: "button", text: "Edit details" }], expect: "Booked, then called off." }],
  },
  {
    // A Closed application's interview: it opens with its status/Outcome badge, and its
    // completed interview has interview notes.
    path: "/applications/[id]/interviews/[interviewId]",
    signedIn: true,
    application: "Vercel",
    interview: "Technical",
    expect: "Closed · Rejected",
    states: [
      {
        name: "interview-heading-editing",
        steps: [{ click: "button", text: "Edit details" }],
        expect: "Save",
      },
      {
        name: "interview-heading-calendar",
        steps: [{ click: "button", text: "Edit details" }, { click: 'main form button[aria-label^="Date, "]' }],
        expect: "Mo",
      },
      {
        name: "delete-interview-page-confirmation",
        steps: [{ click: 'button[aria-label^="More actions"]' }, { click: '[role="menuitem"]', text: "Delete interview" }],
        expect: "with its interview notes and prep notes",
      },
      {
        // A completed interview's prep notes are folded to their first lines.
        name: "interview-prep-notes-open",
        steps: [{ click: "button", text: "Show prep notes" }],
        expect: "Hide prep notes",
      },
      {
        name: "interview-prep-notes-editing",
        steps: [{ click: "button", text: "Show prep notes" }, { click: 'button[aria-label="Edit prep notes"]' }],
        expect: "Closed",
      },
      {
        // Over-limit text (typed past maxLength, as a paste could) fails its check and is never sent,
        // so leaving asks first; a save that went through would let the job seeker leave before the
        // prompt could be checked.
        name: "interview-unsaved-changes-prompt",
        steps: [
          { click: 'button[aria-label="Edit interview notes"]' },
          { fill: 'textarea[id^="what_they_asked-"]', value: "x".repeat(20_001) },
          // "← Vercel", back to the interview's application page.
          { click: "main a", text: "Vercel" },
        ],
        expect: "You have unsaved changes.",
      },
    ],
  },
  {
    // A completed interview whose takeaway shows on the prep for Figma's next interview and for the
    // next Technical elsewhere.
    path: "/applications/[id]/interviews/[interviewId]",
    signedIn: true,
    application: "Figma",
    interview: "Technical",
    expect: "Shows on your next Technical",
  },
  {
    // An upcoming interview: the Before card with its prep notes, the takeaways that
    // apply and They asked last time, its category's record beside it, and interview notes
    // folded until it's over.
    path: "/applications/[id]/interviews/[interviewId]",
    signedIn: true,
    application: "Datadog",
    interview: "Technical",
    expect: "Tell me about a past project.",
  },
  {
    // An upcoming interview with no prep notes: Bigfoot in the empty prep notes card, and
    // interview notes folded to one line.
    path: "/applications/[id]/interviews/[interviewId]",
    signedIn: true,
    application: "Airtable",
    interview: "Hiring Manager",
    expect: "Interview notes open once it’s over.",
  },
  {
    // A deleted interview, a malformed id and another job seeker's interview look the same.
    path: "/applications/[id]/interviews/[interviewId]",
    signedIn: true,
    params: { id: "not-an-application", interviewId: "not-an-interview" },
    expect: "Interview not found",
  },
  { path: "/applications/new", signedIn: false, redirect: "/sign-in" },
  // Add application has no page of its own: opened directly, it goes to the applications list,
  // where Add application opens it as a dialog (the /applications states below).
  { path: "/applications/new", signedIn: true, redirect: "/applications" },
  { path: "/interviews/new", signedIn: false, redirect: "/sign-in" },
  {
    path: "/interviews/new",
    signedIn: true,
    // Shown in the form and in the empty state, not in the loading state.
    expect: "Application",
    states: [
      {
        name: "interview-date-calendar",
        steps: [{ click: 'button[id$="-at"]' }],
        expect: "Mo",
      },
      {
        // Nothing chosen or picked: each error beside its field, announced, nothing sent.
        name: "add-interview-error",
        steps: [{ click: 'button[type="submit"]', text: "Add interview" }],
        expect: "Choose the application this interview belongs to.",
      },
      {
        name: "add-interview-no-applications",
        applications: "none",
        steps: [],
        expect: "An interview belongs to an application",
      },
    ],
  },
  { path: "/account", signedIn: false, redirect: "/sign-in" },
  {
    path: "/account",
    signedIn: true,
    // Text only the loaded page shows: the skeleton has the headings, so waiting for one can catch
    // the page mid-stream, with the skeleton and the loaded page both in the DOM.
    expect: "to confirm",
    states: [
      {
        name: "token-created",
        steps: [
          { fill: 'input[name="name"]', value: "Laptop script" },
          { click: "button", text: "Create access token" },
        ],
        expect: "Copy your access token now",
      },
      {
        name: "revoke-confirmation",
        steps: [{ click: "button", text: "Revoke" }],
        expect: "will stop working straight away",
      },
      // Share links: the test job seeker has one (scripts/dev-applications.mjs).
      {
        name: "share-link-created",
        steps: [
          { click: "button", text: "Share with someone else" },
          { fill: 'input[name="label"]', value: "Uncle Sami" },
          { click: "button", text: "Suggest" },
          { click: "button", text: "Create link" },
        ],
        expect: "You’ll only see this passcode now.",
      },
      {
        name: "change-passcode",
        steps: [{ click: "button", text: "Change passcode" }],
        expect: "Anyone viewing this link is signed out",
      },
      {
        name: "stop-sharing-confirmation",
        steps: [{ click: "button", text: "Stop sharing" }],
        expect: "The link stops working straight away.",
      },
    ],
  },
  // The job seeker's own preview of their journey, behind Google sign-in.
  { path: "/account/journey-preview", signedIn: false, redirect: "/sign-in" },
  { path: "/account/journey-preview", signedIn: true, expect: "This is what your viewers see." },
  // A share link, not behind Google sign-in. An id that was never a link, or a stopped one,
  // shows the same page and names nobody.
  { path: "/journey/[id]", signedIn: false, params: { id: "abcdefghij" }, expect: "This link isn’t active" },
  {
    // `shareLink` is the label of the test job seeker's share link (scripts/dev-applications.mjs),
    // made fresh each run. Signed in or not, a viewer sees the same pages; its viewer cookie is cleared
    // before each state. A wrong passcode is tried at most 3 times a run, under the lock's 5.
    path: "/journey/[id]",
    signedIn: true,
    shareLink: "Mom & Dad",
    expect: "Test shared a job search with you",
    states: [
      {
        name: "share-link-wrong-passcode",
        steps: [
          { fill: 'input[name="passcode"]', value: "not-the-passcode" },
          { click: 'button[type="submit"]', text: "See Test" },
        ],
        expect: "That passcode didn’t match",
      },
      {
        name: "share-link-journey",
        steps: [
          { fill: 'input[name="passcode"]', value: "maple-river-42" },
          { click: 'button[type="submit"]', text: "See Test" },
        ],
        expect: "Where things stand",
      },
      // The journey's header menu: the avatar's on a laptop, the three lines' on a phone.
      {
        name: "share-link-journey-menu",
        steps: [
          { fill: 'input[name="passcode"]', value: "maple-river-42" },
          { click: 'button[type="submit"]', text: "See Test" },
          { click: "header button[aria-expanded]" },
        ],
        expect: "Lock",
      },
    ],
  },
  ...DEMO_PAGES,
];

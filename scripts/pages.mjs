// Every page route, signed out and signed in, for scripts/smoke.mjs and scripts/a11y.mjs.
// scripts/pages.test.ts fails when a src/app page.tsx has no entry here for either state.
//   expect    text the page must show
//   query     a search string to open the page with, without the "?" (`progress=waiting`)
//   holdsApplications
//             opens the page as the job seeker holding scripts/dev-applications.mjs's applications,
//             as `application` does, for a page that lists them
//   params, application, interview
//             what fills a dynamic route's [id] and [interviewId] (scripts/page-path.mjs); a page
//             with `application` is opened by a job seeker holding scripts/dev-applications.mjs's
//             applications, and `interview` names the title of one of that application's interviews
//   redirect  the page must redirect instead (a11y skips it): a path means an HTTP redirect there
//             (src/proxy.ts: signed-out visitors go to /sign-in with `next`); true allows the
//             redirect a page streams while it renders
//   states    what a click or typing opens or reveals (a dialog, a toggled column, an error); a11y
//             checks each one, signed in as a user holding scripts/dev-applications.mjs's
//             applications and access token, and `npm run capture -- --state <name>` captures one. Each step clicks
//             the first element matching `click` whose text includes `text` (with `pointer: true` it
//             presses it first, as a Radix menu opens on pointerdown), or types `value` into
//             the first element matching `fill`; `expect` is text the state must show.
//             `applications: "none"` signs in as a job seeker with no applications instead, for
//             empty states.
/**
 * The text that says `page` has loaded when opened for `state`: an empty state (`applications:
 * "none"`, no steps) is the page as it loads for a job seeker with no applications, so its own
 * `expect`, as the page's may need applications to show.
 */
export function loadedText(page, state) {
  return state?.applications === "none" && state.steps.length === 0 ? state.expect : page.expect;
}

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
    // In the loaded page, not the skeleton: the interviews card's link to the interviews page
    // (BIG-269), which the skeleton holds the place of.
    expect: "View all interviews",
    states: [
      // No applications: Bigfoot and a way to add the first, in place of the cards.
      { name: "no-applications", applications: "none", steps: [], expect: "Your search starts here" },
      // The avatar's menu on a laptop, the three-line menu on a phone (BIG-262): whichever is shown.
      {
        name: "header-menu",
        steps: [{ click: 'header button[aria-expanded]:not([aria-label="Add"])', pointer: true }],
        expect: "Sign out",
      },
    ],
  },
  // The interviews page (BIG-308): Coming up, or Completed (`?show=completed`), beside the calendar.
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
  // The applications list (BIG-252): filtered by progress (`?progress=`) and sorted (`?sort=`).
  { path: "/applications", signedIn: false, redirect: "/sign-in" },
  {
    path: "/applications",
    signedIn: true,
    holdsApplications: true,
    // In the loaded page, not the skeleton: the line under the table pointing to the Done filter. The
    // skeleton has the heading and the filter's label.
    expect: "Pick Done to see",
    states: [
      { name: "applications-sorted-by-location", steps: [{ click: "button", text: "Location" }], expect: "Remote" },
      // The wide-screen toggle group: states open at a laptop's width, so the phone's filter menu is
      // checked by its stories instead (applications-page.stories.tsx, FilterMenuMobile).
      { name: "applications-filtered", steps: [{ click: 'button[role="radio"]', text: "Done" }], expect: "Showing 2 Done" },
      { name: "applications-none", applications: "none", steps: [], expect: "Your search starts here" },
      // Add application opens over the list (BIG-283): a dialog at a laptop's width; the phone's
      // sheet is checked by its stories (add-application-dialog.stories.tsx).
      { name: "add-application", steps: [{ click: "main a", text: "Add application" }], expect: "From Ashby or Greenhouse" },
      {
        // A careers page that only carries `?gh_jid=` isn't a link Bigfoot reads: the API says so
        // without fetching anything, and the error takes the link's hint's place (BIG-284).
        name: "add-application-link-error",
        steps: [
          { click: "main a", text: "Add application" },
          { fill: 'input[id$="-posting_url"]', value: "https://www.dundermifflin.com/careers/?gh_jid=4012345678" },
          { click: 'button[type="submit"]', text: "Add application" },
        ],
        expect: "Bigfoot can only read Ashby and Greenhouse postings.",
      },
      {
        // A company of only spaces is blank once trimmed: the form names the error beside the field
        // and announces it, before anything is sent (BIG-89).
        name: "add-application-error",
        steps: [
          { click: "main a", text: "Add application" },
          { fill: 'input[id$="-company"]', value: "   " },
          { fill: 'input[id$="-title"]', value: "Frontend Engineer" },
          { click: 'button[type="submit"]', text: "Add application" },
        ],
        expect: "Enter the company.",
      },
      {
        // Adding closes the dialog, marks the new row, and says so in a toast with Open.
        name: "application-added",
        steps: [
          { click: "main a", text: "Add application" },
          { fill: 'input[id$="-company"]', value: "Acme" },
          { fill: 'input[id$="-title"]', value: "Frontend Engineer" },
          { click: 'button[type="submit"]', text: "Add application" },
        ],
        expect: "Added Acme",
      },
      {
        // Save posting (BIG-304): the same details saved as a posting, its row marked in the Postings card.
        name: "posting-saved",
        steps: [
          { click: "main a", text: "Add application" },
          { fill: 'input[id$="-company"]', value: "Acme" },
          { fill: 'input[id$="-title"]', value: "Frontend Engineer" },
          { click: 'button[type="button"]', text: "Save posting" },
        ],
        expect: "Saved Acme",
      },
      {
        // Closing with a detail typed asks first, in the dialog: Keep editing / Discard (BIG-125). The
        // backdrop closes both the dialog and a phone's sheet, which has no Close button.
        name: "add-application-unsaved",
        steps: [
          { click: "main a", text: "Add application" },
          { fill: 'input[id$="-company"]', value: "Acme" },
          { click: '[data-slot$="-overlay"]', pointer: true },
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
      // Datadog's Technical is still ahead, so Mark Rejected first asks whether it happened (BIG-222).
      {
        name: "mark-done-dialog",
        steps: [
          { click: "button", text: "Mark done…", pointer: true },
          { click: '[role="menuitem"]', text: "Mark Rejected" },
        ],
        expect: "Did these interviews happen?",
      },
      // ⋯ holds Delete application, and on a phone the Change status choices too. Mark done…, the
      // wide-screen menu, is checked by its story (application-editor.stories.tsx, MarkDone).
      {
        name: "more-menu",
        steps: [{ click: 'button[aria-label^="More actions"]', pointer: true }],
        expect: "Delete application",
      },
      {
        name: "delete-confirmation",
        steps: [
          { click: 'button[aria-label^="More actions"]', pointer: true },
          { click: '[role="menuitem"]', text: "Delete application" },
        ],
        expect: "This can’t be undone",
      },
    ],
  },
  // A Done application (BIG-182): its outcome card with the outcome note and a takeaway, and Ended in
  // Details, whose fields add the done date and outcome note.
  {
    path: "/applications/[id]",
    signedIn: true,
    application: "Vercel",
    expect: "They went with an internal candidate.",
    states: [
      {
        name: "done-details-editing",
        steps: [{ click: 'button[aria-label="Edit details"]' }],
        expect: "Outcome note",
      },
    ],
  },
  // An application with no interviews yet: Bigfoot and a first Add interview (BIG-174).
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
    // A Done application's interview (BIG-119): it opens with its status/Outcome badge, and its
    // completed interview has interview notes.
    path: "/applications/[id]/interviews/[interviewId]",
    signedIn: true,
    application: "Vercel",
    interview: "Technical",
    expect: "Done · Rejected",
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
        steps: [
          { click: 'button[aria-label^="More actions"]', pointer: true },
          { click: '[role="menuitem"]', text: "Delete interview" },
        ],
        expect: "with its interview notes and prep notes",
      },
      {
        // A completed interview's prep notes are folded to their first lines (BIG-180).
        name: "interview-prep-notes-open",
        steps: [{ click: "button", text: "Show prep notes" }],
        expect: "Hide prep notes",
      },
      {
        name: "interview-prep-notes-editing",
        steps: [{ click: "button", text: "Show prep notes" }, { click: 'button[aria-label="Edit prep notes"]' }],
        expect: "Done",
      },
      {
        // What they asked over the limit (typed past the field's maxLength, as a paste could) fails
        // its check and is never sent, so it stays unsaved and leaving asks first. A save that went
        // through would let the job seeker leave before the prompt could be checked. (How it went is
        // a formatting editor, not a textarea, since BIG-214.)
        name: "interview-unsaved-changes-prompt",
        steps: [
          { click: 'button[aria-label="Edit interview notes"]' },
          { fill: 'textarea[id^="what_they_asked-"]', value: "x".repeat(20_001) },
          // "← Vercel", back to the interview's application page (BIG-166).
          { click: "main a", text: "Vercel" },
        ],
        expect: "You have unsaved changes.",
      },
    ],
  },
  {
    // A completed interview whose takeaway shows on the prep for Figma's next interview and for the
    // next Technical elsewhere (BIG-181).
    path: "/applications/[id]/interviews/[interviewId]",
    signedIn: true,
    application: "Figma",
    interview: "Technical",
    expect: "Shows on your next Technical",
  },
  {
    // An upcoming interview (BIG-180): the Before card with its prep notes, the takeaways that
    // apply and They asked last time (BIG-181), and the After card waiting for how it went.
    path: "/applications/[id]/interviews/[interviewId]",
    signedIn: true,
    application: "Datadog",
    interview: "Technical",
    expect: "Tell me about a past project.",
    states: [
      {
        name: "interview-add-interview-notes",
        steps: [{ click: "button", text: "Add interview notes" }],
        expect: "Done",
      },
    ],
  },
  {
    // An upcoming interview with no prep notes: Bigfoot in both empty notes cards (BIG-228).
    path: "/applications/[id]/interviews/[interviewId]",
    signedIn: true,
    application: "Airtable",
    interview: "Hiring Manager",
    expect: "Write down how it went",
  },
  {
    // A deleted interview, a malformed id and another job seeker's interview look the same.
    path: "/applications/[id]/interviews/[interviewId]",
    signedIn: true,
    params: { id: "not-an-application", interviewId: "not-an-interview" },
    expect: "Interview not found",
  },
  { path: "/applications/new", signedIn: false, redirect: "/sign-in" },
  // Add application has no page of its own (BIG-283): opened directly, it goes to the applications list,
  // where Add application opens it as a dialog (the /applications states below).
  { path: "/applications/new", signedIn: true, redirect: "/applications" },
  { path: "/interviews/new", signedIn: false, redirect: "/sign-in" },
  {
    path: "/interviews/new",
    signedIn: true,
    // In the form ("Application") and the empty state ("Add application"), not the loading state.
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
      // Share links (BIG-196): the test job seeker has one, "Mom & Dad" (scripts/dev-applications.mjs).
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
  // The job seeker's own preview of their journey (BIG-198), behind Google sign-in.
  { path: "/account/journey-preview", signedIn: false, redirect: "/sign-in" },
  { path: "/account/journey-preview", signedIn: true, expect: "This is what your viewers see." },
  // A share link (BIG-197), not behind Google sign-in. An id that was never a link, or a stopped one,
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
    ],
  },
];

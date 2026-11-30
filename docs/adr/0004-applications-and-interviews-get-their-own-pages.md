# Applications and interviews get their own pages; the side panel goes away

Amended by ADR 0011: Add application opens over the page it was opened from.

Home opened an application in a side panel beside it, and added one in the same panel. That panel holds every detail, the status, the outcome, and every interview with its interview notes, so it grows crowded. On a phone there is no room for a panel beside anything, and a flow that stacks a picker or calendar over a panel over Home is hard to use there. We decided that adding, reading, and editing an application or an interview each happen on a page of its own (`/applications/new`, `/interviews/new`, then `/applications/[id]` and an interview's page), and that the side panel is removed once those pages exist.

Pages can be linked to and work with Back, and they give a phone flow of one screen at a time: open, edit, go back. The cost is moving between Home and a page instead of keeping Home in view, and rebuilding what the panel does today (unsaved changes on close, saving on leaving a field, showing interviews first) on the pages instead.

## Consequences

- Adding comes first: Add application and Add interview are pages before the application page exists. Until then, adding goes back to Home; afterwards, adding an application opens its page.
- Work planned for the panel targets the application page instead.

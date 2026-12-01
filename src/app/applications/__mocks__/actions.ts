// Storybook's stand-in for ../actions.ts (sb.mock in .storybook/preview.tsx), which runs on the
// server. Each action is a spy that succeeds; a story makes one fail with `mocked(action)`.
import { fn } from "storybook/test";
import type * as actions from "@/app/applications/actions";

export const createApplicationAction = fn<typeof actions.createApplicationAction>(async () => ({ ok: true, id: "new" }));
export const createPostingAction = fn<typeof actions.createPostingAction>(async () => ({ ok: true, id: "new" }));
const READ_FROM_LINK = { ok: true, id: "new", company: "Dunder Mifflin", title: "Engineering Manager, Enterprise" } as const;
export const createApplicationFromLinkAction = fn<typeof actions.createApplicationFromLinkAction>(async () => READ_FROM_LINK);
export const createPostingFromLinkAction = fn<typeof actions.createPostingFromLinkAction>(async () => READ_FROM_LINK);
export const updatePostingAction = fn<typeof actions.updatePostingAction>(async () => ({ ok: true }));
export const markAppliedAction = fn<typeof actions.markAppliedAction>(async () => ({ ok: true }));
// The real one redirects to the new application's page instead of returning.
export const markAppliedAndOpenAction = fn<typeof actions.markAppliedAndOpenAction>(() => new Promise(() => {}));
// The real one redirects to the postings list instead of returning.
export const deletePostingAction = fn<typeof actions.deletePostingAction>(() => new Promise(() => {}));
export const updateApplicationAction = fn<typeof actions.updateApplicationAction>(async () => ({ ok: true }));
// The real one redirects to Home instead of returning, so the caller never hears back.
export const deleteApplicationAction = fn<typeof actions.deleteApplicationAction>(() => new Promise(() => {}));
export const createInterviewAction = fn<typeof actions.createInterviewAction>(async () => ({ ok: true }));
export const updateInterviewAction = fn<typeof actions.updateInterviewAction>(async () => ({ ok: true }));
// Like deleteApplicationAction, the real one redirects (to the application page) instead of returning.
export const deleteInterviewAndLeaveAction = fn<typeof actions.deleteInterviewAndLeaveAction>(() => new Promise(() => {}));

import type { CreateAccessTokenState, CreateShareLinkState, DeleteAccountState } from "@/app/account/actions";
import type { ActionResult, AddedFromLinkResult, CreateResult } from "@/app/applications/actions";
import type { PasscodeState } from "@/app/journey/[id]/actions";
import type { AppActions } from "@/features/shell";
import { DELETE_CONFIRMATION, SHARE_LINKS_MAX } from "@/lib/account";
import type { FromLinkFields, NewShareLink, ShareLink } from "@/lib/api";
import type { ApplicationChanges, InterviewFields, NewApplication, NewPosting, PostingFields } from "@/lib/applications";
import * as change from "@/lib/demo-changes";
import { changeDemo, demoSnapshot, resetDemo } from "@/lib/demo-store";
import { listedLink } from "@/lib/demo-views";
import { applicationHref, DEMO_BASE, interviewDeletedHref, POSTINGS_HREF, underBase } from "@/lib/routes";
import {
  accessTokenNameError,
  applicationErrors,
  fromLinkErrors,
  interviewErrors,
  isValid,
  passcodeError,
  postingErrors,
  shareLinkLabelError,
  summarize,
  type FieldErrors,
} from "@/lib/validation";

// The Demo's actions (docs/adr/0015): each Server Action's checks, then its change made to the data
// in this browser, so nothing reaches Bigfoot. Where a Server Action redirects, these go there too.

const OK = { ok: true } as const;

/** The form's own rules, as the Server Action checks them again, then `act` when they pass. */
function checked<T>(errors: FieldErrors, act: () => T): ActionResult | T {
  return isValid(errors) ? act() : { ok: false, error: summarize(errors), fieldErrors: errors };
}

/** A share link as the Account page lists it: without its passcode, which a page shows only once. */
function listed(id: string): ShareLink {
  return listedLink(demoSnapshot().view.shareLinks.find((l) => l.id === id)!);
}

/**
 * The Demo's twin of every Server Action. `go` opens a page, as a Server Action's redirect does,
 * and settles once it is open, so a delete leaves its page before the page loses what it shows.
 */
export function demoActions(go: (href: string) => Promise<void>): AppActions {
  const goTo = (href: string) => go(underBase(DEMO_BASE, href));

  return {
    async createApplicationAction(fields: NewApplication): Promise<CreateResult> {
      return checked(applicationErrors(fields, { creating: true }), () => {
        let id = "";
        changeDemo((data, make) => {
          const app = change.addApplication(fields, make);
          id = app.id;
          return { ...data, applications: [...data.applications, app] };
        });
        return { ok: true as const, id };
      });
    },
    async createPostingAction(fields: NewPosting): Promise<CreateResult> {
      return checked(postingErrors(fields, { creating: true }), () => {
        let id = "";
        changeDemo((data, make) => {
          const posting = change.addPosting(fields, make);
          id = posting.id;
          return { ...data, postings: [...data.postings, posting] };
        });
        return { ok: true as const, id };
      });
    },
    async createApplicationFromLinkAction(
      fields: FromLinkFields & Pick<NewApplication, "applied_on" | "source">,
    ): Promise<AddedFromLinkResult> {
      return checked(fromLinkErrors(fields, { applying: true }), () => {
        const guess = change.guessFromLink(fields.posting_url);
        const company = fields.company?.trim() || guess.company;
        const title = fields.title?.trim() || guess.title;
        let id = "";
        changeDemo((data, make) => {
          const app = change.addApplication({ ...fields, company, title }, make);
          id = app.id;
          return { ...data, applications: [...data.applications, app] };
        });
        return { ok: true as const, id, company, title };
      });
    },
    async createPostingFromLinkAction(fields: FromLinkFields): Promise<AddedFromLinkResult> {
      return checked(fromLinkErrors(fields, { applying: false }), () => {
        const guess = change.guessFromLink(fields.posting_url);
        const company = fields.company?.trim() || guess.company;
        const title = fields.title?.trim() || guess.title;
        let id = "";
        changeDemo((data, make) => {
          const posting = change.addPosting({ ...fields, company, title }, make);
          id = posting.id;
          return { ...data, postings: [...data.postings, posting] };
        });
        return { ok: true as const, id, company, title };
      });
    },
    async updatePostingAction(id: string, changes: Partial<PostingFields>): Promise<ActionResult> {
      return checked(postingErrors(changes, { creating: false }), () => {
        changeDemo((data, make) => change.changePosting(data, id, changes, make));
        return OK;
      });
    },
    async markAppliedAction(id: string, appliedOn: string): Promise<ActionResult> {
      return checked(applicationErrors({ applied_on: appliedOn }, { creating: false }), () => {
        changeDemo((data, make) => change.markApplied(data, id, appliedOn, make));
        return OK;
      });
    },
    async markAppliedAndOpenAction(id: string, appliedOn: string): Promise<ActionResult> {
      return checked(applicationErrors({ applied_on: appliedOn }, { creating: false }), () => {
        changeDemo((data, make) => change.markApplied(data, id, appliedOn, make));
        void goTo(applicationHref(id));
        return OK;
      });
    },
    async deletePostingAction(id: string): Promise<ActionResult> {
      await goTo(POSTINGS_HREF);
      changeDemo((data) => change.removePosting(data, id));
      return OK;
    },
    async updateApplicationAction(id: string, changes: ApplicationChanges): Promise<ActionResult> {
      return checked(applicationErrors(changes, { creating: false }), () => {
        changeDemo((data, make) => change.changeApplication(data, id, changes, make));
        return OK;
      });
    },
    async deleteApplicationAction(id: string): Promise<ActionResult> {
      await goTo("/home");
      changeDemo((data) => change.removeApplication(data, id));
      return OK;
    },
    async createInterviewAction(applicationId: string, fields: Partial<InterviewFields>): Promise<ActionResult> {
      return checked(interviewErrors(fields, { creating: true }), () => {
        changeDemo((data, make) => change.addInterview(data, applicationId, fields, make));
        return OK;
      });
    },
    async updateInterviewAction(applicationId: string, id: string, changes: Partial<InterviewFields>): Promise<ActionResult> {
      return checked(interviewErrors(changes), () => {
        changeDemo((data, make) => change.changeInterview(data, applicationId, id, changes, make));
        return OK;
      });
    },
    async deleteInterviewAndLeaveAction(applicationId: string, id: string): Promise<ActionResult> {
      await goTo(interviewDeletedHref(applicationId));
      changeDemo((data) => change.removeInterview(data, applicationId, id));
      return OK;
    },

    async createAccessTokenAction(_: CreateAccessTokenState, form: FormData): Promise<CreateAccessTokenState> {
      const name = form.get("name");
      const nameError = accessTokenNameError(name);
      if (nameError) return { error: null, nameError, created: null };
      let created: CreateAccessTokenState["created"] = null;
      changeDemo((data, make) => {
        const { token, ...listedToken } = change.addAccessToken(String(name), make);
        created = { ...listedToken, token };
        return { ...data, accessTokens: [listedToken, ...data.accessTokens] };
      });
      return { error: null, created };
    },
    async revokeAccessTokenAction(id: string) {
      changeDemo((data) => change.removeAccessToken(data, id));
      return OK;
    },
    async createShareLinkAction(_: CreateShareLinkState, form: FormData): Promise<CreateShareLinkState> {
      const label = form.get("label");
      const passcode = form.get("passcode");
      const labelError = shareLinkLabelError(label);
      const passcodeProblem = passcodeError(passcode);
      if (labelError || passcodeProblem) return { error: null, labelError, passcodeError: passcodeProblem, created: null };
      if (demoSnapshot().data.shareLinks.length >= SHARE_LINKS_MAX) {
        return { error: `You can have up to ${SHARE_LINKS_MAX} share links. Stop sharing one to make another.`, created: null };
      }
      let created: NewShareLink | null = null;
      changeDemo((data, make) => {
        const link = change.addShareLink(String(label), String(passcode), make);
        created = link;
        return { ...data, shareLinks: [link, ...data.shareLinks] };
      });
      return { error: null, created };
    },
    async renewShareLinkAction(id: string) {
      changeDemo((data, make) => change.renewShareLink(data, id, make));
      return { ok: true as const, link: listed(id) };
    },
    async changePasscodeAction(id: string, passcode: string) {
      const problem = passcodeError(passcode);
      if (problem) return { ok: false as const, error: problem };
      changeDemo((data, make) => change.changePasscode(data, id, passcode, make));
      return { ok: true as const, link: { ...listed(id), passcode } };
    },
    async stopSharingAction(id: string) {
      changeDemo((data) => change.removeShareLink(data, id));
      return OK;
    },
    async deleteAccountAction(_: DeleteAccountState, form: FormData): Promise<DeleteAccountState> {
      if (String(form.get("confirmation") ?? "").trim() !== DELETE_CONFIRMATION)
        return { error: `Type ${DELETE_CONFIRMATION} to confirm.` };
      await go("/");
      resetDemo();
      return { error: null };
    },
    async signOutAction() {
      await go("/");
    },

    async openJourneyAction(id: string, _: PasscodeState, form: FormData): Promise<PasscodeState> {
      const link = demoSnapshot().data.shareLinks.find((l) => l.id === id);
      if (!link || String(form.get("passcode") ?? "") !== link.passcode) return { status: "wrong" };
      changeDemo((data, make) => change.openShareLink(data, id, make));
      return { status: "idle" };
    },
    async lockAction(id: string) {
      changeDemo((data) => change.lockShareLink(data, id));
    },
  };
}

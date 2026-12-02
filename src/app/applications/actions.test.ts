import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as api from "@/lib/api";
import type { Application } from "@/lib/applications";
import { findCurrentUser } from "@/lib/dal";
import { XSS_URLS } from "@/test/xss";
import {
  createApplicationAction,
  createApplicationFromLinkAction,
  createPostingAction,
  createPostingFromLinkAction,
  deleteApplicationAction,
  deleteInterviewAndLeaveAction,
  deletePostingAction,
  markAppliedAction,
  markAppliedAndOpenAction,
  updateApplicationAction,
  updateInterviewAction,
  updatePostingAction,
} from "@/app/applications/actions";

// The API client is mocked at its module, keeping ApiError real so actions can tell it apart.
vi.mock("@/lib/api", async () => {
  const { ApiError } = await vi.importActual<typeof import("@/lib/api")>("@/lib/api");
  return {
    ApiError,
    createApplication: vi.fn(),
    createApplicationFromLink: vi.fn(),
    createPosting: vi.fn(),
    createPostingFromLink: vi.fn(),
    updatePosting: vi.fn(),
    markApplied: vi.fn(),
    deletePosting: vi.fn(),
    updateApplication: vi.fn(),
    deleteApplication: vi.fn(),
    updateInterview: vi.fn(),
    deleteInterview: vi.fn(),
  };
});
vi.mock("@/lib/dal", () => ({ findCurrentUser: vi.fn() }));
vi.mock("next/cache", () => ({ refresh: vi.fn(), updateTag: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
// @/lib/api imports server-only, which throws outside a React Server Components build.
vi.mock("server-only", () => ({}));

const user = { id: "seeker-1", name: "Sam", firstName: "Sam", email: "sam@example.com", image: null };

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(findCurrentUser).mockResolvedValue(user);
});

describe("Applications Server Actions", () => {
  it("make the change as the signed-in job seeker, then refresh the page", async () => {
    expect(await updateApplicationAction("app-1", { company: "Birch" })).toEqual({ ok: true });
    expect(api.updateApplication).toHaveBeenCalledWith("seeker-1", "app-1", { company: "Birch" });
    expect(refresh).toHaveBeenCalledOnce();
    // The cached read that Home and the application page share is expired, for this job seeker only.
    expect(updateTag).toHaveBeenCalledExactlyOnceWith("applications:seeker-1");
  });

  it("ask a signed-out job seeker to sign in again, without calling the API", async () => {
    vi.mocked(findCurrentUser).mockResolvedValue(null);
    expect(await updateApplicationAction("app-1", {})).toEqual({
      ok: false,
      error: "Your session has ended. Sign in again.",
    });
    expect(api.updateApplication).not.toHaveBeenCalled();
  });

  it("check what they're sent with the forms' rules, without calling the API, because anyone can call them", async () => {
    expect(await updateApplicationAction("app-1", { posting_url: XSS_URLS[0], company: "" })).toEqual({
      ok: false,
      error: "Enter the company. 1 more field needs fixing.",
      fieldErrors: { company: "Enter the company.", posting_url: "Enter a link that starts with http:// or https://." },
    });
    expect(await createApplicationAction({ company: "Birch" } as never)).toMatchObject({
      ok: false,
      fieldErrors: { title: "Enter the title." },
    });
    expect(await updateInterviewAction("app-1", "int-1", { category: "<script>" as never })).toMatchObject({
      ok: false,
      fieldErrors: { category: "Choose an interview category." },
    });
    expect(api.updateApplication).not.toHaveBeenCalled();
    expect(api.createApplication).not.toHaveBeenCalled();
    expect(api.updateInterview).not.toHaveBeenCalled();
    expect(refresh).not.toHaveBeenCalled();
  });

  it("pass on the API's own error message", async () => {
    vi.mocked(api.updateApplication).mockRejectedValue(new api.ApiError(422, "Outcome is required"));
    expect(await updateApplicationAction("app-1", { company: "Birch" })).toEqual({
      ok: false,
      error: "Outcome is required",
    });
    expect(refresh).not.toHaveBeenCalled();
  });

  it("say the server is unreachable for any other failure, and log it", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(api.updateApplication).mockRejectedValue(new TypeError("fetch failed"));
    expect(await updateApplicationAction("app-1", {})).toEqual({
      ok: false,
      error: "Couldn’t reach Bigfoot’s server. Try again.",
    });
    expect(log).toHaveBeenCalled();
  });
});

describe("adding and deleting an application", () => {
  const fields = { company: "Birch", title: "Engineer", applied_on: "2026-11-30" } as const;

  it("give back the new application's id, so the form can open its page", async () => {
    vi.mocked(api.createApplication).mockResolvedValue({ id: "new-id" } as Awaited<ReturnType<typeof api.createApplication>>);
    expect(await createApplicationAction(fields)).toEqual({ ok: true, id: "new-id" });
    expect(api.createApplication).toHaveBeenCalledWith("seeker-1", fields);
    expect(refresh).toHaveBeenCalledOnce();
  });

  it("give no id when adding fails", async () => {
    vi.mocked(api.createApplication).mockRejectedValue(new api.ApiError(422, "Title is required"));
    expect(await createApplicationAction(fields)).toEqual({ ok: false, error: "Title is required" });
  });

  it("delete the application and go to Home, without refreshing the page it was on", async () => {
    await deleteApplicationAction("app-1");
    expect(api.deleteApplication).toHaveBeenCalledWith("seeker-1", "app-1");
    expect(redirect).toHaveBeenCalledWith("/home");
    expect(refresh).not.toHaveBeenCalled();
    // Home, where it goes, must not list the deleted application from the cache.
    expect(updateTag).toHaveBeenCalledExactlyOnceWith("applications:seeker-1");
  });

  it("stay on the page and say why when deleting fails", async () => {
    vi.mocked(api.deleteApplication).mockRejectedValue(new api.ApiError(404, "Application not found"));
    expect(await deleteApplicationAction("app-1")).toEqual({ ok: false, error: "Application not found" });
    expect(redirect).not.toHaveBeenCalled();
    expect(updateTag).not.toHaveBeenCalled();
  });
});

describe("deleting an interview from its own page", () => {
  it("deletes it and goes to its application page, which says so, without refreshing the page it was on", async () => {
    await deleteInterviewAndLeaveAction("app-1", "int-1");
    expect(api.deleteInterview).toHaveBeenCalledWith("seeker-1", "app-1", "int-1");
    expect(redirect).toHaveBeenCalledWith("/applications/app-1?deleted=interview");
    expect(refresh).not.toHaveBeenCalled();
    expect(updateTag).toHaveBeenCalledExactlyOnceWith("applications:seeker-1");
  });

  it("stays on the page and says why when deleting fails", async () => {
    vi.mocked(api.deleteInterview).mockRejectedValue(new api.ApiError(404, "Interview not found"));
    expect(await deleteInterviewAndLeaveAction("app-1", "int-1")).toEqual({ ok: false, error: "Interview not found" });
    expect(redirect).not.toHaveBeenCalled();
  });
});

describe("createApplicationFromLinkAction (BIG-284)", () => {
  const LINK = "https://jobs.ashbyhq.com/dundermifflin/2509c10c-7cc6-4675-8c7b-cd32ec81ea8b";

  it("adds the posting as the signed-in job seeker and gives back the company and title it was added with", async () => {
    vi.mocked(api.createApplicationFromLink).mockResolvedValue({
      id: "new-1",
      company: "Dunder Mifflin",
      title: "Engineering Manager, Enterprise",
    } as Application);
    const fields = { posting_url: LINK, applied_on: "2026-11-30" } as const;
    expect(await createApplicationFromLinkAction(fields)).toEqual({
      ok: true,
      id: "new-1",
      company: "Dunder Mifflin",
      title: "Engineering Manager, Enterprise",
    });
    expect(api.createApplicationFromLink).toHaveBeenCalledWith("seeker-1", fields);
    expect(updateTag).toHaveBeenCalledExactlyOnceWith("applications:seeker-1");
  });

  it.each([
    [
      { reason: "unsupported", board: null },
      "Bigfoot can only read Ashby and Greenhouse postings. Check the link, or enter the company and title below.",
    ],
    [
      { reason: "not_found", board: "ashby" },
      "Couldn’t find that posting on Ashby. It may have closed. Check the link, or enter the company and title below.",
    ],
    [
      { reason: "unreachable", board: "greenhouse" },
      "Couldn’t reach Greenhouse right now. Try again, or enter the company and title below.",
    ],
  ] as const)("words a link that gave no posting (%j) as the link's field error", async (problem, message) => {
    vi.mocked(api.createApplicationFromLink).mockRejectedValue(new api.ApiError(422, "No posting", undefined, problem));
    expect(await createApplicationFromLinkAction({ posting_url: LINK, applied_on: "2026-11-30" })).toEqual({
      ok: false,
      error: message,
      fieldErrors: { posting_url: message },
    });
    expect(refresh).not.toHaveBeenCalled();
  });

  it("checks what it's sent, without calling the API", async () => {
    expect(await createApplicationFromLinkAction({ posting_url: "  ", applied_on: "2026-11-30" })).toMatchObject({
      ok: false,
      fieldErrors: { posting_url: "Paste a posting link, or enter the company and title." },
    });
    expect(await createApplicationFromLinkAction({ posting_url: "x".repeat(2_049), company: "", applied_on: "2026-11-30" })).toMatchObject({
      ok: false,
      fieldErrors: { posting_url: "Posting link can be at most 2,048 characters.", company: "Enter the company." },
    });
    expect(await createApplicationFromLinkAction({ posting_url: LINK, applied_on: "someday" })).toMatchObject({
      ok: false,
      fieldErrors: { applied_on: "Enter the date you applied." },
    });
    // Add application adds it Active: no status to send.
    expect(await createApplicationFromLinkAction({ posting_url: LINK, applied_on: "2026-11-30", status: "closed" } as never)).toMatchObject(
      {
        ok: false,
        fieldErrors: { status: "This isn’t a field Bigfoot stores." },
      },
    );
    expect(await createApplicationFromLinkAction(null as never)).toMatchObject({ ok: false });
    expect(api.createApplicationFromLink).not.toHaveBeenCalled();
  });
});

describe("postings (BIG-304)", () => {
  const LINK = "https://jobs.ashbyhq.com/dundermifflin/2509c10c-7cc6-4675-8c7b-cd32ec81ea8b";

  it("save a posting from its company and title, and give back its id", async () => {
    vi.mocked(api.createPosting).mockResolvedValue({ id: "p-1" } as Awaited<ReturnType<typeof api.createPosting>>);
    expect(await createPostingAction({ company: "Birch", title: "Engineer" })).toEqual({ ok: true, id: "p-1" });
    expect(api.createPosting).toHaveBeenCalledWith("seeker-1", { company: "Birch", title: "Engineer" });
    expect(updateTag).toHaveBeenCalledExactlyOnceWith("applications:seeker-1");
  });

  it.each([
    { company: "Birch", title: "Engineer", applied_on: "2026-11-30" },
    { company: "Birch", title: "Engineer", status: "active" },
    { company: "", title: "Engineer" },
  ])("never save a posting with an applied date or a status, or without its company and title: %j", async (fields) => {
    expect(await createPostingAction(fields as never)).toMatchObject({ ok: false });
    expect(api.createPosting).not.toHaveBeenCalled();
  });

  it("save a posting from its link, with no applied date", async () => {
    vi.mocked(api.createPostingFromLink).mockResolvedValue({ id: "p-1", company: "Dunder Mifflin", title: "EM" } as Awaited<
      ReturnType<typeof api.createPostingFromLink>
    >);
    expect(await createPostingFromLinkAction({ posting_url: LINK })).toEqual({
      ok: true,
      id: "p-1",
      company: "Dunder Mifflin",
      title: "EM",
    });
    expect(api.createPostingFromLink).toHaveBeenCalledWith("seeker-1", { posting_url: LINK });
    expect(await createPostingFromLinkAction({ posting_url: LINK, applied_on: "2026-11-30" } as never)).toMatchObject({
      ok: false,
      fieldErrors: { applied_on: "This isn’t a field Bigfoot stores." },
    });
    expect(api.createPostingFromLink).toHaveBeenCalledOnce();
  });

  it("edit a posting's details, checked as an application's are", async () => {
    expect(await updatePostingAction("p-1", { title: "Staff Engineer", location: "remote" })).toEqual({ ok: true });
    expect(api.updatePosting).toHaveBeenCalledWith("seeker-1", "p-1", { title: "Staff Engineer", location: "remote" });
    expect(await updatePostingAction("p-1", { posting_url: "jobs.example.com" })).toMatchObject({ ok: false });
    expect(await updatePostingAction("p-1", { outcome: "offer" } as never)).toMatchObject({ ok: false });
    expect(api.updatePosting).toHaveBeenCalledOnce();
  });

  it("mark a posting applied on the day given, and refresh the postings list it was on", async () => {
    expect(await markAppliedAction("p-1", "2026-11-30")).toEqual({ ok: true });
    expect(api.markApplied).toHaveBeenCalledWith("seeker-1", "p-1", "2026-11-30");
    expect(refresh).toHaveBeenCalledOnce();
    expect(await markAppliedAction("p-1", "someday")).toMatchObject({
      ok: false,
      fieldErrors: { applied_on: "Enter the date you applied." },
    });
    expect(api.markApplied).toHaveBeenCalledOnce();
  });

  it("mark a posting applied from its page and go to the application's page, without refreshing (BIG-305)", async () => {
    await markAppliedAndOpenAction("p-1", "2026-11-28");
    expect(api.markApplied).toHaveBeenCalledWith("seeker-1", "p-1", "2026-11-28");
    expect(redirect).toHaveBeenCalledWith("/applications/p-1");
    expect(refresh).not.toHaveBeenCalled();
    expect(await markAppliedAndOpenAction("p-1", "someday")).toMatchObject({ ok: false });
    expect(redirect).toHaveBeenCalledOnce();
  });

  it("delete a posting and go to the postings list, without refreshing the page it was on", async () => {
    await deletePostingAction("p-1");
    expect(api.deletePosting).toHaveBeenCalledWith("seeker-1", "p-1");
    expect(redirect).toHaveBeenCalledWith("/postings");
    expect(refresh).not.toHaveBeenCalled();
  });
});

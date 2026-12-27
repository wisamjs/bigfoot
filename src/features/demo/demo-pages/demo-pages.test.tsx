import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  DemoAccount,
  DemoApplication,
  DemoApplications,
  DemoHome,
  DemoInterview,
  DemoInterviews,
  DemoJourneyPreview,
  DemoNewInterview,
  DemoPosting,
  DemoPostings,
  DemoReports,
  DemoSharedJourney,
} from "@/features/demo/demo-pages/demo-pages";
import { NOW } from "@/test/clock";
import { demoData } from "@/lib/demo-data";
import type { DemoSnapshot } from "@/lib/demo-store";
import { demoView } from "@/lib/demo-views";

// Which page each Demo route shows: the page's own component, with every page stubbed to its name
// and the props this test reads, its skeleton before the browser has read the Demo's data, or not found.

let snapshot: DemoSnapshot | null = null;
vi.mock("@/features/demo/demo-provider/demo-provider", () => ({ useDemoSnapshot: () => snapshot }));

const redirect = vi.fn((href: string) => {
  throw new Error(`redirect ${href}`);
});
vi.mock("next/navigation", () => ({ redirect: (href: string) => redirect(href) }));

/** A stub page that names itself, with what this test checks of its props. */
function stub(name: string) {
  return function Page(props: Record<string, unknown>) {
    const said = ["subtitle", "editDetails", "count"].filter((key) => key in props).map((key) => `${key}=${String(props[key])}`);
    const kind = (props.page as { kind?: string } | undefined)?.kind;
    return (
      <div data-testid="page">
        {[name, ...said, ...(kind ? [`kind=${kind}`] : [])].join(" ")}
        {props.children as ReactNode}
      </div>
    );
  };
}

vi.mock("@/features/home", () => ({ HomePage: stub("HomePage"), HomePageSkeleton: stub("HomePageSkeleton") }));
vi.mock("@/features/interviews", () => ({
  InterviewsPage: stub("InterviewsPage"),
  InterviewsPageSkeleton: stub("InterviewsPageSkeleton"),
}));
vi.mock("@/features/reports", () => ({ ReportsPage: stub("ReportsPage"), ReportsPageSkeleton: stub("ReportsPageSkeleton") }));
vi.mock("@/features/account", () => ({ AccountPage: stub("AccountPage"), AccountPageSkeleton: stub("AccountPageSkeleton") }));
vi.mock("@/features/shell", () => ({ FormPage: stub("FormPage"), ApplicationsBreadcrumb: stub("ApplicationsBreadcrumb") }));
vi.mock("@/features/journey", () => ({
  JourneyPreview: stub("JourneyPreview"),
  JourneySkeleton: stub("JourneySkeleton"),
  SharedPage: stub("SharedPage"),
  SharedPageSkeleton: stub("SharedPageSkeleton"),
}));
vi.mock("@/features/applications", () =>
  Object.fromEntries(
    [
      "ApplicationNotFoundPage",
      "ApplicationPage",
      "ApplicationPageSkeleton",
      "ApplicationsPage",
      "ApplicationsPageSkeleton",
      "InterviewNotFoundPage",
      "InterviewPage",
      "InterviewPageSkeleton",
      "NewInterviewForm",
      "PostingNotFoundPage",
      "PostingPage",
      "PostingPageSkeleton",
      "PostingsPage",
      "PostingsPageSkeleton",
    ].map((name) => [name, stub(name)]),
  ),
);

const fresh = (): DemoSnapshot => {
  const data = demoData(NOW);
  return { data, view: demoView(data, NOW), persistent: true };
};

/** The text of the page `page` shows. */
function shown(page: ReactNode) {
  render(page);
  return screen.getAllByTestId("page")[0].textContent;
}

/** Where `page` redirects to: its redirect throws, as Next.js's does, before anything renders. */
function redirectedBy(page: ReactNode) {
  vi.spyOn(console, "error").mockImplementation(() => {});
  expect(() => render(page)).toThrow(/^redirect /);
  return redirect.mock.calls.at(-1)?.[0];
}

/** A route's params, already resolved as React's `use` reads a settled promise, so nothing suspends. */
const params = <T,>(value: T) => Object.assign(Promise.resolve(value), { status: "fulfilled", value });

beforeEach(() => {
  snapshot = fresh();
  redirect.mockClear();
});

describe("the Demo's pages before the browser has read its data (BIG-216)", () => {
  it.each([
    [<DemoHome key="home" />, "HomePageSkeleton"],
    [<DemoApplications key="applications" />, "ApplicationsPageSkeleton"],
    [<DemoPostings key="postings" />, "PostingsPageSkeleton"],
    [<DemoInterviews key="interviews" />, "InterviewsPageSkeleton"],
    [<DemoReports key="reports" />, "ReportsPageSkeleton"],
    [<DemoApplication key="application" params={params({ id: "x" })} />, "ApplicationPageSkeleton"],
    [<DemoInterview key="interview" params={params({ id: "x", interviewId: "y" })} searchParams={params({})} />, "InterviewPageSkeleton"],
    [<DemoPosting key="posting" params={params({ id: "x" })} />, "PostingPageSkeleton"],
    [<DemoNewInterview key="new" searchParams={params({})} />, "FormPage"],
    [<DemoAccount key="account" apiUrl="" />, "AccountPageSkeleton"],
    [<DemoJourneyPreview key="preview" />, "JourneySkeleton"],
    [<DemoSharedJourney key="shared" params={params({ id: "demoFamily" })} />, "SharedPageSkeleton"],
  ])("shows its skeleton (%#)", (page, skeleton) => {
    snapshot = null;
    expect(shown(page)).toBe(skeleton);
  });
});

describe("the Demo's pages (BIG-216)", () => {
  it.each([
    [<DemoHome key="home" />, "HomePage"],
    [<DemoApplications key="applications" />, "ApplicationsPage"],
    [<DemoPostings key="postings" />, "PostingsPage"],
    [<DemoInterviews key="interviews" />, "InterviewsPage"],
    [<DemoReports key="reports" />, "ReportsPage"],
    [<DemoJourneyPreview key="preview" />, "JourneyPreview"],
  ])("shows the signed-in page with the Demo's data (%#)", (page, name) => {
    expect(shown(page)).toBe(name);
  });

  it("shows an application, or not found, or the posting with that id", () => {
    expect(shown(<DemoApplication params={params({ id: "demo-application-01" })} />)).toBe("ApplicationPage");
  });

  it("shows a finished application, with nothing ahead to look back from", () => {
    const closed = snapshot!.view.applications.find((a) => a.status === "closed")!;
    expect(shown(<DemoApplication params={params({ id: closed.id })} />)).toBe("ApplicationPage");
  });

  it("shows Application not found for an id it doesn't hold", () => {
    expect(shown(<DemoApplication params={params({ id: "gone" })} />)).toBe("ApplicationNotFoundPage");
  });

  it("opens the posting when the id is a posting's", () => {
    expect(redirectedBy(<DemoApplication params={params({ id: "demo-posting-1" })} />)).toBe("/postings/demo-posting-1");
  });

  it("shows an interview, in Edit details when asked, an upcoming one too, or not found", () => {
    expect(
      shown(
        <DemoInterview
          params={params({ id: "demo-application-01", interviewId: "demo-application-01-i1" })}
          searchParams={params({ edit: "details" })}
        />,
      ),
    ).toBe("InterviewPage editDetails=true");
  });

  it("shows an upcoming interview", () => {
    const app = snapshot!.view.applications.find((a) => a.id === "demo-application-01")!;
    const ahead = app.interviews.find((i) => !i.completed && !i.cancelled)!;
    expect(shown(<DemoInterview params={params({ id: app.id, interviewId: ahead.id })} searchParams={params({})} />)).toBe(
      "InterviewPage editDetails=false",
    );
  });

  it("shows Interview not found for an interview or application it doesn't hold", () => {
    expect(shown(<DemoInterview params={params({ id: "demo-application-01", interviewId: "gone" })} searchParams={params({})} />)).toBe(
      "InterviewNotFoundPage",
    );
  });

  it("shows a posting, or not found", () => {
    expect(shown(<DemoPosting params={params({ id: "demo-posting-1" })} />)).toBe("PostingPage");
  });

  it("shows Posting not found for an id it doesn't hold", () => {
    expect(shown(<DemoPosting params={params({ id: "gone" })} />)).toBe("PostingNotFoundPage");
  });

  it("opens the application once a posting is applied to", () => {
    expect(redirectedBy(<DemoPosting params={params({ id: "demo-application-01" })} />)).toBe("/applications/demo-application-01");
  });

  it("asks which application on Add interview, unless one is chosen", () => {
    expect(shown(<DemoNewInterview searchParams={params({})} />)).toBe("FormPageNewInterviewForm");
  });

  it("names the chosen application on Add interview", () => {
    expect(shown(<DemoNewInterview searchParams={params({ application: "demo-application-01" })} />)).toMatch(
      /^FormPage subtitle=Larchmont Labs · Senior Frontend Engineer/,
    );
  });

  it("shows the Account page with Robin's count", () => {
    expect(shown(<DemoAccount apiUrl="http://api.example" />)).toBe(`AccountPage count=${snapshot!.view.applications.length}`);
  });

  it("shows a share link's passcode page until this browser opens it", () => {
    expect(shown(<DemoSharedJourney params={params({ id: "demoFamily" })} />)).toBe("SharedPage kind=passcode");
  });
});

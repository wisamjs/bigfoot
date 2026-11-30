import { beforeEach, describe, expect, it, vi } from "vitest";
import * as api from "@/lib/api";
import { JOB_SEEKER_MANIFEST } from "@/lib/web-app-manifest";
import { GET } from "@/app/journey/[id]/manifest.webmanifest/route";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof api>();
  return { ApiError: actual.ApiError, getShareLinkStatus: vi.fn() };
});

const ID = "k7Qm2x9PaB";

async function manifestFor(id: string) {
  const response = await GET(new Request(`https://bigfoot.test/journey/${id}/manifest.webmanifest`), {
    params: Promise.resolve({ id }),
  });
  return { contentType: response.headers.get("content-type"), manifest: await response.json() };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("a share link's web app manifest", () => {
  it("names the journey for the job seeker and always opens it", async () => {
    vi.mocked(api.getShareLinkStatus).mockResolvedValue({ shared_by: "Wisam Zaghal", expired: false, locked: false });
    const { contentType, manifest } = await manifestFor(ID);
    expect(contentType).toBe("application/manifest+json");
    expect(manifest).toMatchObject({
      name: "Wisam’s Bigfoot",
      short_name: "Wisam’s Bigfoot",
      start_url: `/journey/${ID}`,
      scope: `/journey/${ID}`,
      display: "standalone",
      // The job seeker's icons and colours: the same Bigfoot on the Home Screen.
      background_color: JOB_SEEKER_MANIFEST.background_color,
      theme_color: JOB_SEEKER_MANIFEST.theme_color,
      icons: JOB_SEEKER_MANIFEST.icons,
    });
    expect(manifest).not.toHaveProperty("description");
  });

  it("is plain Bigfoot for a link made before names were stored", async () => {
    vi.mocked(api.getShareLinkStatus).mockResolvedValue({ shared_by: null, expired: true, locked: false });
    const { manifest } = await manifestFor(ID);
    expect(manifest).toMatchObject({ name: "Bigfoot", short_name: "Bigfoot", start_url: `/journey/${ID}`, scope: `/journey/${ID}` });
  });

  it("names nobody for a stopped or unknown link", async () => {
    vi.mocked(api.getShareLinkStatus).mockResolvedValue(null);
    const { manifest } = await manifestFor(ID);
    expect(manifest).toMatchObject({ name: "Bigfoot", start_url: `/journey/${ID}` });
  });

  it("never asks the API about an id no share link could have, nor lets it point elsewhere", async () => {
    const { manifest } = await manifestFor("../x");
    expect(api.getShareLinkStatus).not.toHaveBeenCalled();
    expect(manifest).toMatchObject({ name: "Bigfoot", start_url: "/journey/..%2Fx", scope: "/journey/..%2Fx" });
  });
});

import { describe, expect, it } from "vitest";
import { postingProblemMessage } from "@/lib/postings";

describe("postingProblemMessage (BIG-284)", () => {
  it.each([
    [
      { reason: "unsupported", board: null },
      "Bigfoot can only read Ashby and Greenhouse job postings. Check the link, or enter the company and title below.",
    ],
    [
      { reason: "not_found", board: "ashby" },
      "Couldn’t find that job posting on Ashby. It may have closed. Check the link, or enter the company and title below.",
    ],
    [
      { reason: "not_found", board: "greenhouse" },
      "Couldn’t find that job posting on Greenhouse. It may have closed. Check the link, or enter the company and title below.",
    ],
    [
      { reason: "unreachable", board: "greenhouse" },
      "Couldn’t reach Greenhouse right now. Try again, or enter the company and title below.",
    ],
    [{ reason: "unreachable", board: "ashby" }, "Couldn’t reach Ashby right now. Try again, or enter the company and title below."],
  ] as const)("words %j for the job seeker", (problem, message) => {
    expect(postingProblemMessage(problem)).toBe(message);
  });
});

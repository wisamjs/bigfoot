import type { PostingProblem } from "@/lib/api";

/** Each board as the job seeker knows it. */
const BOARD_NAMES = { ashby: "Ashby", greenhouse: "Greenhouse" } as const;

/** What Add application asks for when it has neither a job posting link nor the company and title (BIG-284). */
export const LINK_OR_DETAILS = "Paste a job posting link, or enter the company and title.";

/**
 * Why a job posting link gave no posting to add, in the job seeker's words, shown under the link
 * (BIG-284). Each says what to do next: the company and title are right below.
 */
export function postingProblemMessage({ reason, board }: PostingProblem): string {
  if (reason === "unsupported" || board === null) {
    return "Bigfoot can only read Ashby and Greenhouse job postings. Check the link, or enter the company and title below.";
  }
  if (reason === "not_found") {
    return `Couldn’t find that job posting on ${BOARD_NAMES[board]}. It may have closed. Check the link, or enter the company and title below.`;
  }
  return `Couldn’t reach ${BOARD_NAMES[board]} right now. Try again, or enter the company and title below.`;
}

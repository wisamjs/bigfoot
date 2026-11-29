import { describe, expect, it } from "vitest";
import { deletedApplicationsText } from "@/features/account/account-page/account-text";

describe("deletedApplicationsText", () => {
  it.each([
    [undefined, "all of your applications"],
    [0, "all 0 of your applications"],
    [1, "your 1 application"],
    [4, "all 4 of your applications"],
  ])("says %s applications as %j", (count, expected) => {
    expect(deletedApplicationsText(count)).toBe(expected);
  });
});

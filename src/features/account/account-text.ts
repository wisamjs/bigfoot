/**
 * What Delete account says it removes: "your 1 application", "all 4 of your applications", or "all of
 * your applications" while the count loads.
 */
export function deletedApplicationsText(count: number | undefined): string {
  if (count === undefined) return "all of your applications";
  return count === 1 ? "your 1 application" : `all ${count} of your applications`;
}

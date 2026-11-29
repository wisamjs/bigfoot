import { JourneyView } from "@/features/journey/journey-view/journey-view";
import { PreviewBanner } from "@/features/journey/preview-banner/preview-banner";
import type { Journey } from "@/lib/journey";

/**
 * The job seeker's preview of their journey (/account/journey-preview, BIG-198): the page a viewer
 * sees, under a banner back to the Account page, with no Lock. The API leaves `shared_by` out of a
 * preview, so it is `sharedBy`, the name a new share link would carry. `now` is for stories.
 */
export function JourneyPreview({ journey, sharedBy, now }: { journey: Journey; sharedBy: string; now?: Date }) {
  return <JourneyView journey={{ ...journey, shared_by: sharedBy }} banner={<PreviewBanner />} now={now} />;
}

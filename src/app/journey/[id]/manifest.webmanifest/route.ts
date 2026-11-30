import { shareLinkPath } from "@/lib/share-links";
import { shareLinkAppName } from "@/lib/viewer";
import { shareLinkManifest } from "@/lib/web-app-manifest";

/**
 * A share link's web app manifest (BIG-298): added to a Home Screen, the journey is "Wisam’s Bigfoot"
 * and always opens `/journey/<id>`, never the landing page a viewer can't use. Outside sign-in, as
 * the journey is; next.config.ts gives it the journey's Referrer-Policy and X-Robots-Tag.
 */
export async function GET(_request: Request, { params }: RouteContext<"/journey/[id]/manifest.webmanifest">) {
  const { id } = await params;
  // Encoded, so an id that is no share link's can't point the icon at another page.
  const manifest = shareLinkManifest(await shareLinkAppName(id), shareLinkPath(encodeURIComponent(id)));
  return Response.json(manifest, { headers: { "content-type": "application/manifest+json" } });
}

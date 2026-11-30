import type { MetadataRoute } from "next";
import { JOB_SEEKER_MANIFEST } from "@/lib/web-app-manifest";

/** The Home Screen's Bigfoot for everyone but a share link's viewer, served at /manifest.webmanifest. */
export default function manifest(): MetadataRoute.Manifest {
  return JOB_SEEKER_MANIFEST;
}

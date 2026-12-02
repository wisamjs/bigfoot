// Runs once the servers are up, before any test: notes how far the dev server's log has got, so
// smoke reads only what this run logged. A dev server that just started has emptied it.
import { existsSync, statSync } from "node:fs";
import { DEV_LOG } from "./browser.mts";

export default function globalSetup() {
  process.env.DEV_LOG_OFFSET = String(existsSync(DEV_LOG) ? statSync(DEV_LOG).size : 0);
}

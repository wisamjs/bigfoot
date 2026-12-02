import { writeFileSync } from "node:fs";
import { test } from "@playwright/test";

test("runs until stopped", async () => {
  writeFileSync(process.env.STARTED!, "");
  await new Promise(() => {});
});

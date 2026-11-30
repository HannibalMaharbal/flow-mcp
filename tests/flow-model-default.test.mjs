import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { PLAYBOOK } from "../dist/playbook.js";

test("Lite stays the Studio default and the playbook marks retiring models", () => {
  const studio = readFileSync(new URL("../studio/index.html", import.meta.url), "utf8");
  assert.match(studio, /shots: \{ project: "MyFilm", model: "Veo 3\.1 - Lite"/);
  assert.match(PLAYBOOK.models["Veo 3.1 - Lite"], /Default for video/);
  assert.match(PLAYBOOK.models["Omni 1.1 Flash"], /Explicit approval required/);
  for (const model of ["Omni 1.1 Flash", "Veo 3.1 - Fast", "Veo 3.1 - Quality"]) {
    assert.match(PLAYBOOK.models[model], /Ends 05\.12\.2026/);
  }
});

import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { buildResolveFcpxml } from "../dist/assemble.js";
import { draftDirectorStoryboard, parseDirectorJson } from "../dist/director.js";
import { JobQueue } from "../dist/queue.js";

test("buildResolveFcpxml generates FCPXML 1.9 timeline with media-rep, audioRole, and gapless integer frame offsets", () => {
  const xml = buildResolveFcpxml({
    name: "Mein&Film",
    width: 1920,
    height: 1080,
    clips: [
      { path: "/tmp/scene-01.mp4", duration: 4.02, hasAudio: true },
      { path: "/tmp/scene-02.mp4", duration: 6.01, hasAudio: false },
    ],
    holdDuration: 1.5,
    music: "/tmp/bg.mp3",
    voiceover: "/tmp/vo.wav",
    totalDuration: 11.53,
  });
  assert.match(xml, /<fcpxml version="1\.9">/);
  assert.match(xml, /name="Mein&amp;Film"/);
  assert.doesNotMatch(xml, /<asset [^>]*src="/);
  assert.doesNotMatch(xml, / role="/);
  assert.match(xml, /<media-rep kind="original-media" src="file:\/\/\/tmp\/scene-01\.mp4"\/>/);
  assert.match(xml, /<asset-clip ref="r2" offset="0\/24s" name="scene-01\.mp4" start="0\/24s" duration="96\/24s"/);
  assert.match(xml, /<asset-clip ref="r3" offset="96\/24s" name="scene-02\.mp4" start="0\/24s" duration="144\/24s"/);
  assert.match(xml, /<gap name="Freeze Hold" offset="240\/24s" start="0\/24s" duration="36\/24s"\/>/);
  assert.match(xml, /lane="-1".*audioRole="music"/);
  assert.match(xml, /lane="1".*audioRole="dialogue"/);
});

test("parseDirectorJson strips fences and validates shots", () => {
  const ok = parseDirectorJson('```json\n{"shots":["Scene 1","Scene 2"],"voiceover":"Hallo"}\n```');
  assert.deepEqual(ok, { shots: ["Scene 1", "Scene 2"], voiceover: "Hallo" });
  assert.equal(parseDirectorJson("not json"), null);
  assert.equal(parseDirectorJson('{"shots":[]}'), null);
});

test("draftDirectorStoryboard uses Ollama when available and falls back when offline", async () => {
  const mockFetch = async (url) => {
    if (String(url).endsWith("/api/tags")) {
      return new Response(JSON.stringify({ models: [{ name: "gemma4-oc:32k" }] }), { status: 200 });
    }
    return new Response(
      JSON.stringify({ response: JSON.stringify({ shots: ["Wide shot", "Close up", "Action", "Outro"], voiceover: "Text" }) }),
      { status: 200 },
    );
  };

  const ok = await draftDirectorStoryboard({ topic: "Test", length: "30s", fetchImpl: mockFetch });
  assert.equal(ok.source, "ollama");
  assert.equal(ok.model, "gemma4-oc:32k");
  assert.equal(ok.shots.length, 4);
  assert.equal(ok.voiceover, "Text");

  const tooFew = await draftDirectorStoryboard({ topic: "Test", length: "600s", fetchImpl: mockFetch });
  assert.equal(tooFew.source, "unavailable");

  const offline = await draftDirectorStoryboard({
    topic: "Test",
    fetchImpl: async () => {
      throw new Error("ECONNREFUSED");
    },
  });
  assert.equal(offline.source, "unavailable");
  assert.match(offline.reason, /ECONNREFUSED/);
});

test("JobQueue persists completed jobs and marks interrupted running jobs failed on restart", async () => {
  const dir = mkdtempSync(join(tmpdir(), "flow-queue-state-"));
  const stateFile = join(dir, "queue-state.json");
  try {
    const q1 = new JobQueue(async () => ["/tmp/scene-01.mp4"], undefined, stateFile);
    const job = q1.add({
      prompt: "test",
      type: "video",
      max_credits: 10,
      output_dir: dir,
      file_stem: "scene-01",
    });
    await new Promise((r) => setTimeout(r, 40));
    assert.equal(q1.get(job.id)?.status, "done");

    const q2 = new JobQueue(async () => [], undefined, stateFile);
    assert.equal(q2.get(job.id)?.status, "done");
    assert.deepEqual(q2.get(job.id)?.files, ["/tmp/scene-01.mp4"]);

    writeFileSync(
      stateFile,
      JSON.stringify([
        { id: "run-1", status: "running", params: { prompt: "x", type: "video", max_credits: 10, output_dir: dir, file_stem: "s" }, files: [], attempts: 1, createdAt: new Date().toISOString() },
        { id: "que-1", status: "queued", params: { prompt: "y", type: "video", max_credits: 10, output_dir: dir, file_stem: "s2" }, files: [], attempts: 0, createdAt: new Date().toISOString() },
      ]),
    );
    const q3 = new JobQueue(async () => [], undefined, stateFile);
    assert.equal(q3.get("run-1")?.status, "failed");
    assert.equal(q3.get("que-1")?.status, "cancelled");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { test } from "node:test";
process.env.FLOW_MCP_PAUSE_MIN_S = "0";
process.env.FLOW_MCP_PAUSE_MAX_S = "0";
const { JobQueue } = await import("../dist/queue.js");

test("completed automation jobs can be read after restart without rerunning them", async (t) => {
  const store = mkdtempSync(join(tmpdir(), "flow-jobs-"));
  t.after(() => rmSync(store, { recursive: true, force: true }));
  const queue = new JobQueue(async () => ["scene-01.mp4"], store);
  const job = queue.add({
    prompt: "offline fixture",
    type: "video",
    max_credits: 0,
    expected_flow_project: "fixture",
    output_dir: store,
    file_stem: "scene-01",
  });
  assert.equal(new JobQueue(() => assert.fail("must never resubmit"), store).get(job.id), undefined);
  await new Promise((resolve) => setImmediate(resolve));

  const queueModule = new URL("../dist/queue.js", import.meta.url).href;
  const output = execFileSync(process.execPath, ["--input-type=module", "-e", `
    import assert from "node:assert/strict";
    const [module, store, id] = process.argv.slice(1);
    const { JobQueue } = await import(module);
    const restarted = new JobQueue(() => assert.fail("must never resubmit"), store);
    assert.equal(restarted.retry(id), undefined);
    console.log(JSON.stringify(restarted.get(id)));
  `, queueModule, store, job.id], { encoding: "utf8" });
  assert.deepEqual(JSON.parse(output), JSON.parse(JSON.stringify(job)));
});

test("automation publishes to a relative output root and replays saved results after restart", async (t) => {
  const { mock } = await import("node:test");
  const root = mkdtempSync(join(tmpdir(), "flow-core-restart-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  process.env.FLOW_MCP_HOME = join(root, "home");
  process.env.FLOW_MCP_OUTPUT = relative(process.cwd(), join(root, "output"));

  const actual = await import("../dist/flow.js");
  function writeClip({ params }) {
    mkdirSync(params.output_dir, { recursive: true });
    const file = join(params.output_dir, `${params.file_stem}.mp4`);
    writeFileSync(file, "offline clip");
    return [file];
  }
  const runGeneration = mock.fn(async (job) => writeClip(job));
  mock.module("../dist/flow.js", { namedExports: { ...actual, runGeneration } });
  const { LocalCore, shapes } = await import("../dist/core.js");
  const { z } = await import("zod");
  const args = z.object(shapes.generate).parse({
    project: "offline-flow",
    scenes: [{ prompt: "Offline fixture", max_credits: 0 }],
    automation: {
      request_id: "offline-restart",
      flow_project_id: "00000000-0000-4000-8000-000000000001",
      credit_budget: 0,
    },
  });

  const result = await new LocalCore().generate(args);
  await new Promise((resolve) => setImmediate(resolve));
  const restarted = new LocalCore();
  const replay = await restarted.generate(args);
  assert.deepEqual(replay.job_ids, result.job_ids);
  assert.equal((await restarted.wait({ job_ids: result.job_ids, timeout_seconds: 0 })).success, true);
  assert.equal(readFileSync(join(result.output_dir, "scene-01.mp4"), "utf8"), "offline clip");
  assert.equal(runGeneration.mock.callCount(), 1);

  const escapedArgs = {
    ...args, project: "queued-escape", automation: { ...args.automation, request_id: "queued-escape" },
  };
  const core = new LocalCore();
  let release;
  runGeneration.mock.mockImplementationOnce((job) => new Promise((resolve) => { release = () => resolve(writeClip(job)); }));
  await core.generate({ ...args, automation: { ...args.automation, request_id: "hold-first-job" } });
  const escaped = await core.generate(escapedArgs);
  const outside = join(root, "outside");
  mkdirSync(outside);
  symlinkSync(outside, escaped.output_dir, "dir");
  release();
  const blocked = await core.wait({ job_ids: escaped.job_ids, timeout_seconds: 2 });
  assert.equal(blocked.success, false);
  assert.match(blocked.jobs[0].error, /without a symbolic link/);
  assert.equal(runGeneration.mock.callCount(), 2);

  await t.test("a project replaced by a symlink during generation receives no output", async () => {
    const project = "active-escape";
    const target = join(result.output_dir, "..", project);
    const original = `${target}-original`;
    runGeneration.mock.mockImplementationOnce(async (job) => {
      renameSync(target, original);
      symlinkSync(outside, target, "dir");
      return writeClip(job);
    });
    const generated = await core.generate({ ...args, project, automation: { ...args.automation, request_id: project } });
    await new Promise((resolve) => setImmediate(resolve));
    const status = await core.wait({ job_ids: generated.job_ids, timeout_seconds: 0 });
    assert.equal(status.success, false);
    assert.match(status.jobs[0].error, /output directory changed/);
    assert.deepEqual(status.jobs[0].files, []);
    assert.deepEqual(readdirSync(outside), []);
    assert.deepEqual(readdirSync(original), []);
    assert.equal(readdirSync(process.env.FLOW_MCP_HOME).some((entry) => entry.startsWith("automation-output-")), false);
  });

  const unfinished = { ...args, automation: { ...args.automation, request_id: "offline-interrupted" } };
  runGeneration.mock.mockImplementationOnce(() => new Promise(() => {}));
  const interrupted = await new LocalCore().generate(unfinished);
  const again = new LocalCore();
  await assert.rejects(again.generate(unfinished), /restart.*Check Flow/);
  const status = await again.wait({ job_ids: interrupted.job_ids, timeout_seconds: 0 });
  assert.deepEqual(status.missing_job_ids, interrupted.job_ids);
  assert.equal(status.success, false);
  assert.equal(runGeneration.mock.callCount(), 4);

  await t.test("wait reports a failure to persist a completed automation job", async () => {
    const store = join(process.env.FLOW_MCP_HOME, "automation-results");
    renameSync(store, `${store}-saved`);
    writeFileSync(store, "blocks directory creation");
    const core = new LocalCore();
    const { job_ids } = await core.generate({ ...args, automation: { ...args.automation, request_id: "write-failure" } });
    await new Promise((resolve) => setImmediate(resolve));
    const result = await core.wait({ job_ids, timeout_seconds: 0 });
    assert.equal(result.finished, true);
    assert.equal(result.jobs[0].status, "done");
    assert.equal(result.success, false);
    assert.equal(result.jobs[0].recovery_persisted, false);
  });
});

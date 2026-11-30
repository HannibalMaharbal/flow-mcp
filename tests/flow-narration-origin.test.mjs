import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, renameSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { mock, test } from "node:test";
import { z } from "zod";

const root = mkdtempSync(join(tmpdir(), "flow-origin-"));
process.env.FLOW_MCP_HOME = join(root, "home");
process.env.FLOW_MCP_OUTPUT = join(root, "output");
process.env.HF_HUB_CACHE = join(root, "hub");
delete process.env.FLOW_MCP_WHISPER;
delete process.env.FLOW_MCP_WHISPER_MODEL;

mock.module("node:os", { namedExports: { ...(await import("node:os")), homedir: () => root } });
mock.module("../dist/gemini.js", {
  namedExports: {
    GEMINI_VOICES: [],
    geminiKey: () => "mock",
    saveGeminiKey: async () => {},
    speakWithGemini: async (_text, _voice, output) => {
      writeFileSync(output, "Gemini audio fixture".repeat(8192));
      return { output, duration: 2 };
    },
  },
});

const captions = await import("../dist/captions.js");
mock.module("../dist/captions.js", {
  namedExports: { ...captions, captionSetup: async () => ({ ready: true }), transcribe: async () => ({ text: "Line", model: "fixture" }) },
});

const render = mock.fn(() => assert.fail("Rejected audio must never reach the renderer"));
const mix = mock.fn(() => assert.fail("Rejected audio must never reach the voice mixer"));
mock.module("../dist/assemble.js", {
  namedExports: {
    assemble: render,
    voiceTrack: mix,
  },
});
mock.module("../dist/queue.js", {
  namedExports: {
    JobQueue: class {
      jobs = new Map();
      list() { return [...this.jobs.values()]; }
      get(id) { return this.jobs.get(id); }
      add(params) {
        assert.equal(params.output_dir, join(realpathSync(process.env.FLOW_MCP_OUTPUT), "restart-test"));
        const job = { id: "original-job", status: "queued", params, files: [], attempts: 0 };
        this.jobs.set(job.id, job);
        return job;
      }
    },
  },
});

const { LocalCore, shapes, validateNarrationSources } = await import("../dist/core.js");
const { captionSetup } = captions;
const assembleArgs = z.object(shapes.assemble);
const generateArgs = z.object(shapes.generate);

function assertStagedAudio(copy, source) {
  assert.notEqual(copy, source);
  assert.deepEqual(readFileSync(copy), readFileSync(source));
}

test("assembly uses the checked audio bytes after its source file and symlink change", async () => {
  const core = new LocalCore();
  const { output } = await core.narrate({ project: "test", text: "Line", voice: "Charon" });
  const originalBytes = readFileSync(output);
  const alias = join(root, "replaceable-narration.m4a");
  const replacement = join(root, "replacement-narration.m4a");
  writeFileSync(replacement, "unchecked replacement");
  symlinkSync(output, alias);
  let staging;
  render.mock.mockImplementationOnce(async ({ voiceover }) => {
    staging = dirname(voiceover);
    if (process.platform !== "win32") assert.equal(statSync(staging).mode & 0o777, 0o700);
    writeFileSync(output, "changed original");
    rmSync(alias);
    symlinkSync(replacement, alias);
    assert.deepEqual(readFileSync(voiceover), originalBytes);
    await new Promise((resolve) => setImmediate(resolve));
    assert.deepEqual(readFileSync(voiceover), originalBytes);
    return { output: "verified-film.mp4" };
  });
  const args = assembleArgs.parse({
    project: "test", voiceover: alias, gemini_voice_confirmed: true,
    expected_flow_project: "00000000-0000-4000-8000-000000000001",
  });
  try {
    assert.equal((await core.assemble(args)).output, "verified-film.mp4");
    assert.equal(existsSync(staging), false);
  } finally {
    writeFileSync(output, originalBytes);
  }
});

test("Studio outputs exclude pending narration", async () => {
  const dir = join(process.env.FLOW_MCP_OUTPUT, "pending-list");
  mkdirSync(dir, { recursive: true });
  for (const name of [".pending-take.m4a", "narration-01.m4a"]) writeFileSync(join(dir, name), "");
  const { projects } = await new LocalCore().outputs();
  assert.deepEqual(projects.find((project) => project.dir === dir).files.map((file) => file.name), ["narration-01.m4a"]);
});

test("assemble refuses registered Gemini audio under its original path, copy, renamed path and symlink", async () => {
  const { output } = await new LocalCore().narrate({ project: "test", text: "Line", voice: "Charon" });
  const core = new LocalCore();
  const deny = (file, confirmed) => assert.rejects(
    core.assemble(assembleArgs.parse({ project: "test", voiceover: file, human_voice_confirmed: confirmed })),
    /Gemini-generated narration/,
  );
  await deny(output, true);
  await deny(output, undefined);
  const copy = join(root, "copy.wav");
  const renamed = join(root, "renamed.wav");
  const linked = join(root, "linked.wav");
  copyFileSync(output, copy);
  renameSync(output, renamed);
  symlinkSync(renamed, linked);
  for (const file of [copy, renamed, linked]) await deny(file, true);
  await assert.rejects(core.assemble(assembleArgs.parse({ project: "test", music: copy })), /Gemini-generated narration/);
  await assert.rejects(core.assemble(assembleArgs.parse({ project: "test", voice_lines: [{ file: linked, at: 0 }], human_voice_confirmed: true })), /Gemini-generated narration/);
  const human = join(root, "human.wav");
  writeFileSync(human, "different audio fixture");
  await assert.doesNotReject(validateNarrationSources([human], true));
});

test("MLX readiness requires the launcher and a complete local main snapshot", { skip: process.platform !== "darwin" }, async () => {
  const launcherDir = join(root, "Hannibal/02_AI/Projekte/video-toolkit/.venv/bin");
  mkdirSync(launcherDir, { recursive: true });
  writeFileSync(join(launcherDir, "mlx_whisper"), "#!/bin/sh\n", { mode: 0o755 });
  assert.notEqual((await captionSetup()).engine, "mlx");
  const model = join(process.env.HF_HUB_CACHE, "models--mlx-community--whisper-large-v3-turbo");
  const revision = "a".repeat(40);
  const snapshot = join(model, "snapshots", revision);
  mkdirSync(snapshot, { recursive: true });
  mkdirSync(join(model, "refs"));
  writeFileSync(join(model, "refs", "main"), revision);
  writeFileSync(join(snapshot, "config.json"), "{}");
  assert.notEqual((await captionSetup()).engine, "mlx");
  writeFileSync(join(snapshot, "weights.safetensors"), "mock weights");
  const setup = await captionSetup();
  assert.equal(setup.ready, true);
  assert.equal(setup.engine, "mlx");
});

test("automation rejects a linked output directory before reserving a request", async () => {
  const outside = join(root, "outside");
  mkdirSync(outside);
  mkdirSync(process.env.FLOW_MCP_OUTPUT, { recursive: true });
  symlinkSync(outside, join(process.env.FLOW_MCP_OUTPUT, "linked-project"), "dir");
  await assert.rejects(new LocalCore().generate(generateArgs.parse({
    project: "linked-project",
    scenes: [{ prompt: "Test", max_credits: 0 }],
    automation: { request_id: "test-link", flow_project_id: "00000000-0000-4000-8000-000000000001", credit_budget: 0 },
  })), /without a symbolic link/);
});

test("automation assemble rejects a linked project while interactive assemble still uses it", async () => {
  const outside = mkdtempSync(join(root, "outside-cut-"));
  const dir = join(process.env.FLOW_MCP_OUTPUT, "linked-cut");
  mkdirSync(process.env.FLOW_MCP_OUTPUT, { recursive: true });
  symlinkSync(outside, dir, "dir");
  const core = new LocalCore();
  const args = assembleArgs.parse({ project: "linked-cut" });
  const calls = render.mock.callCount();
  await assert.rejects(core.assemble({
    ...args, expected_flow_project: "00000000-0000-4000-8000-000000000001",
  }), /without a symbolic link/);
  assert.equal(render.mock.callCount(), calls);
  assert.deepEqual(readdirSync(outside), []);

  render.mock.mockImplementationOnce((options) => {
    assert.equal(options.dir, dir);
    const output = join(options.dir, "final.mp4");
    writeFileSync(output, "film fixture");
    return { output };
  });
  assert.equal((await core.assemble(args)).output, join(dir, "final.mp4"));
  assert.equal(readFileSync(join(outside, "final.mp4"), "utf8"), "film fixture");
});

test("assemble validates the selected voice lines and ignores an unused voiceover", async () => {
  const core = new LocalCore();
  const { output: gemini } = await core.narrate({ project: "test", text: "Line", voice: "Charon" });
  const args = { project: "test", voiceover: gemini, human_voice_confirmed: true };
  await assert.rejects(core.assemble(assembleArgs.parse(args)), /Gemini-generated narration/);
  await assert.rejects(core.assemble(assembleArgs.parse({ ...args, voice_lines: [] })), /Gemini-generated narration/);

  const human = join(root, "human-line.wav");
  writeFileSync(human, "human voice line fixture");
  const voice_lines = [{ file: human, at: 0 }];
  const track = { file: join(root, "mixed.wav") };
  mix.mock.mockImplementationOnce((lines) => {
    assert.deepEqual(lines.map(({ file, ...line }) => line), voice_lines.map(({ file, ...line }) => line));
    lines.forEach(({ file }, index) => assertStagedAudio(file, voice_lines[index].file));
    return track;
  });
  render.mock.mockImplementationOnce(({ voiceover }) => {
    assert.equal(voiceover, track.file);
    return { output: "film.mp4" };
  });
  const film = await core.assemble(assembleArgs.parse({
    ...args,
    voiceover: join(root, "missing-old-voiceover.wav"),
    voice_lines,
  }));
  assert.deepEqual(film, { output: "film.mp4", voice: track });
});

test("assemble confirms registered Gemini and unregistered narration independently", async () => {
  const core = new LocalCore();
  const { output: gemini } = await core.narrate({ project: "test", text: "Line", voice: "Charon" });
  const take = { project: "test", voiceover: gemini };
  await assert.rejects(
    core.assemble(assembleArgs.parse({ ...take, human_voice_confirmed: true })),
    /requires gemini_voice_confirmed: true/,
  );
  render.mock.mockImplementationOnce(({ voiceover }) => {
    assertStagedAudio(voiceover, gemini);
    return { output: "gemini-film.mp4" };
  });
  assert.deepEqual(
    await core.assemble(assembleArgs.parse({ ...take, gemini_voice_confirmed: true })),
    { output: "gemini-film.mp4" },
  );
  render.mock.mockImplementationOnce(({ voiceover }) => {
    assertStagedAudio(voiceover, gemini);
    return { output: "automation-film.mp4" };
  });
  const automation = assembleArgs.parse({
    ...take, gemini_voice_confirmed: true, expected_flow_project: "00000000-0000-4000-8000-000000000001",
  });
  assert.equal((await core.assemble(automation)).output, "automation-film.mp4");

  const changed = join(root, "different-bytes.m4a");
  writeFileSync(changed, "fixture with different bytes");
  const voice_lines = [{ file: gemini, at: 0 }, { file: changed, at: 2 }];
  const args = { project: "test", voice_lines, gemini_voice_confirmed: true };
  await assert.rejects(core.assemble(assembleArgs.parse(args)), /unregistered narration files/);
  mix.mock.mockImplementationOnce((lines) => {
    assert.deepEqual(lines.map(({ file, ...line }) => line), voice_lines.map(({ file, ...line }) => line));
    lines.forEach(({ file }, index) => assertStagedAudio(file, voice_lines[index].file));
    return { file: "mixed.wav" };
  });
  render.mock.mockImplementationOnce(({ voiceover }) => {
    assert.equal(voiceover, "mixed.wav");
    return { output: "mixed-film.mp4" };
  });
  assert.equal(
    (await core.assemble(assembleArgs.parse({ ...args, human_voice_confirmed: true }))).output,
    "mixed-film.mp4",
  );
});

test("automation requires technical proof for unregistered narration despite human confirmation", async () => {
  const core = new LocalCore();
  const file = join(root, "unregistered-automation.wav");
  writeFileSync(file, "unregistered narration fixture");
  const args = { project: "test", voiceover: file, human_voice_confirmed: true };
  const expected_flow_project = "00000000-0000-4000-8000-000000000001";
  const callsBefore = render.mock.callCount();

  for (const narration of [{ voiceover: file }, { voice_lines: [{ file, at: 0 }] }]) {
    await assert.rejects(core.assemble(assembleArgs.parse({
      ...narration, project: args.project, human_voice_confirmed: true, expected_flow_project,
    })), /Automation requires technically verified narration/);
  }
  assert.equal(render.mock.callCount(), callsBefore);

  render.mock.mockImplementationOnce(({ voiceover }) => {
    assertStagedAudio(voiceover, file);
    return { output: "interactive-film.mp4" };
  });
  assert.equal((await core.assemble(assembleArgs.parse(args))).output, "interactive-film.mp4");
});

test("automation accepts unregistered music only from the configured directory", async (t) => {
  const previous = process.env.FLOW_MCP_MUSIC_DIR;
  t.after(() => {
    if (previous === undefined) delete process.env.FLOW_MCP_MUSIC_DIR;
    else process.env.FLOW_MCP_MUSIC_DIR = previous;
  });
  const directory = join(root, "approved-music");
  const music = join(directory, "track.wav");
  const outside = join(root, "unapproved-track.wav");
  const linked = join(directory, "outside.wav");
  mkdirSync(directory);
  writeFileSync(music, "approved track fixture");
  writeFileSync(outside, "unapproved track fixture");
  symlinkSync(outside, linked);

  const args = { project: "test", expected_flow_project: "00000000-0000-4000-8000-000000000001" };
  const core = new LocalCore();
  const cut = (file) => core.assemble(assembleArgs.parse({ ...args, music: file }));
  const callsBefore = render.mock.callCount();
  delete process.env.FLOW_MCP_MUSIC_DIR;
  await assert.rejects(cut(music), /FLOW_MCP_MUSIC_DIR/);
  process.env.FLOW_MCP_MUSIC_DIR = directory;
  await assert.rejects(cut(outside), /FLOW_MCP_MUSIC_DIR/);
  await assert.rejects(cut(linked), /FLOW_MCP_MUSIC_DIR/);
  assert.equal(render.mock.callCount(), callsBefore);

  render.mock.mockImplementationOnce((options) => {
    assertStagedAudio(options.music, music);
    return { output: "music-film.mp4" };
  });
  assert.equal((await cut(music)).output, "music-film.mp4");
});

test("automation returns active jobs on replay and rejects replay with a fresh queue", async () => {
  const args = generateArgs.parse({
    project: "restart-test",
    scenes: [{ prompt: "Test", max_credits: 0 }],
    automation: { request_id: "restart-test", flow_project_id: "00000000-0000-4000-8000-000000000001", credit_budget: 0 },
  });
  const core = new LocalCore();
  const original = await core.generate(args);
  assert.deepEqual(original.job_ids, ["original-job"]);
  assert.deepEqual(await core.generate(args), original);
  await assert.rejects(new LocalCore().generate(args), /no longer in the queue.*restart.*Check Flow/);
});

test("Gemini in the cut requires a synthesis record with a matching hash and passing WER", async () => {
  const core = new LocalCore();
  const { output } = await core.narrate({ project: "test", text: "Line", voice: "Charon" });
  const hash = createHash("sha256").update(readFileSync(output)).digest("hex");
  const proof = join(process.env.FLOW_MCP_HOME, "gemini-narration-hashes", hash);
  const verified = JSON.parse(readFileSync(proof, "utf8"));
  assert.equal(verified.sha256, hash);
  const args = assembleArgs.parse({
    project: "test", voiceover: output, human_voice_confirmed: true, gemini_voice_confirmed: true,
  });

  try {
    for (const record of [
      "",
      JSON.stringify({ ...verified, sha256: "wrong" }),
      JSON.stringify({ ...verified, wer: 1, transcript: "Other" }),
      JSON.stringify({ ...verified, wer: 0, transcript: "Other" }),
    ]) {
      writeFileSync(proof, record);
      await assert.rejects(core.assemble(args), /matching synthesis record with WER/);
    }
    rmSync(proof);
    await assert.rejects(core.assemble(args), /matching Gemini synthesis record with WER/);

    writeFileSync(proof, JSON.stringify(verified));
    writeFileSync(output, "altered audio");
    await assert.rejects(core.assemble(args), /matching Gemini synthesis record with WER/);
  } finally {
    writeFileSync(proof, JSON.stringify(verified));
  }
});

test("assemble has no legacy synthesis or voice extraction exports", async () => {
  const { execFileSync } = await import("node:child_process");
  execFileSync(process.execPath, ["--input-type=module", "-e", `
    import assert from "node:assert/strict";
    const audio = await import(process.argv[1]);
    for (const name of ["localVoices", "speakLocally", "edgeVoices", "speakWithEdge", "extractAudio"]) {
      assert.equal(Object.hasOwn(audio, name), false, name);
    }
  `, new URL("../dist/assemble.js", import.meta.url).href]);
});

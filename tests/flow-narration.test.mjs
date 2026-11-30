import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { mock, test } from "node:test";
import { z } from "zod";

process.env.FLOW_MCP_OUTPUT = mkdtempSync(join(tmpdir(), "flow-narration-test-"));
process.env.FLOW_MCP_HOME = mkdtempSync(join(tmpdir(), "flow-narration-home-"));
process.env.FLOW_MCP_WHISPER = join(process.env.FLOW_MCP_HOME, "missing-whisper");
const voices = [{ name: "Charon", description: "Informative" }];
const speak = mock.fn(async (text, _voice, output, _style) => {
  writeFileSync(output, text);
  return { output, duration: 2 };
});
let key = "configured-in-test";

mock.module("../dist/gemini.js", {
  namedExports: {
    GEMINI_VOICES: voices,
    geminiKey: () => key,
    saveGeminiKey: async () => {},
    speakWithGemini: speak,
  },
});

const captions = await import("../dist/captions.js");
const transcribe = mock.fn(async (file) => ({
  text: readFileSync(file, "utf8"),
  model: "fixture",
}));
const captionSetup = mock.fn(async () => ({ ready: true }));
mock.module("../dist/captions.js", { namedExports: { ...captions, captionSetup, transcribe } });

const { LocalCore, shapes } = await import("../dist/core.js");
const schema = z.object(shapes.narrate);
const core = new LocalCore();
const request = { project: "Test", text: " Hallo.", style: "warm" };

test("missing local Whisper rejects narration before any Gemini call", async () => {
  captionSetup.mock.mockImplementationOnce(captions.captionSetup);
  await assert.rejects(core.narrate(schema.parse(request)), /requires local Whisper.*Install it/);
  assert.equal(speak.mock.callCount(), 0);
  assert.equal(transcribe.mock.callCount(), 0);
  assert.deepEqual(readdirSync(process.env.FLOW_MCP_OUTPUT), []);
});

test("Gemini is the default and receives the selected voice and style", async () => {
  const args = schema.parse(request);
  const [first, second] = await Promise.all([core.narrate(args), core.narrate(args)]);
  assert.equal(first.engine, "gemini");
  assert.equal(first.voice, "Charon");
  assert.equal(first.credits, 0);
  assert.equal(first.duration, 2);
  assert.equal(dirname(first.output), join(process.env.FLOW_MCP_OUTPUT, "Test"));
  assert.match(first.output, /\.m4a$/);
  assert.notEqual(first.output, second.output);
  const [line, voice, pending, style] = speak.mock.calls[0].arguments;
  assert.deepEqual([line, voice, style], ["Hallo.", "Charon", "warm"]);
  assert.equal(dirname(pending), dirname(first.output));
});

for (const engine of ["mac", "edge"]) {
  test(`${engine} is blocked by the schema and the core`, async () => {
    assert.equal(schema.safeParse({ ...request, engine }).success, false);
    const calls = speak.mock.callCount();
    await assert.rejects(core.narrate({ ...request, engine }), /Only Gemini/);
    assert.equal(speak.mock.callCount(), calls);
  });
}

test("the voice library exposes Gemini and reports key readiness", async () => {
  const available = await core.voices();
  assert.deepEqual(available.gemini, voices);
  assert.deepEqual(available.mac, []);
  assert.deepEqual(available.edge, []);
  assert.equal(available.gemini_ready, true);

  const calls = speak.mock.callCount();
  key = undefined;
  try {
    assert.equal((await core.voices()).gemini_ready, false);
    await assert.rejects(core.narrate(schema.parse(request)), /GEMINI_API_KEY/);
    assert.equal(speak.mock.callCount(), calls);
  } finally {
    key = "configured-in-test";
  }
});

test("Gemini rejects a project name that resolves outside the output root", async () => {
  const calls = speak.mock.callCount();
  await assert.rejects(core.narrate(schema.parse({ ...request, project: ".." })), /project folder name/);
  assert.equal(speak.mock.callCount(), calls);
});

test("Gemini publishes at 5% WER and discards takes above 5%", async () => {
  const text = "eins zwei drei vier fünf sechs sieben acht neun zehn elf zwölf dreizehn vierzehn fünfzehn sechzehn siebzehn achtzehn neunzehn zwanzig";
  const project = "wer";
  transcribe.mock.mockImplementationOnce(async () => ({ text: text.replace("zwanzig", "falsch"), model: "fixture" }));
  const result = await core.narrate(schema.parse({ project, text }));
  const before = readdirSync(dirname(result.output));
  transcribe.mock.mockImplementationOnce(async () => ({ text: text.replace("neunzehn zwanzig", "falsch anders"), model: "fixture" }));
  await assert.rejects(core.narrate(schema.parse({ project, text })), /WER 10.0% exceeds 5%/);
  assert.deepEqual(readdirSync(dirname(result.output)), before);
});

// Run after building with: node --experimental-test-module-mocks --test
import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { z } from "zod";

let page;
mock.module("../dist/chrome.js", {
  namedExports: {
    FLOW_URL: "https://flow.google.com/",
    HOME_DIR: "/unused",
    chromeExecutable: () => assert.fail("Unexpected Chrome launch"),
    getFlowPage: async () => page,
    inEnglish: (url) => url,
  },
});

const { downloadAsset, listAssets, runGeneration } = await import("../dist/flow.js");
const project = "12345678-1234-1234-1234-123456789abc";
const submitted = new Error("Mock reached Start generation");

test("media operations reject a redirect to another project before accessing the grid", async () => {
  const home = "https://flow.google.com/";
  const other = home + "project/1152013d-21d8-4277-b54a-ca9973b089b6";
  let url;
  page = {
    url: () => url,
    goto: async (target) => {
      assert.equal(target, home + "project/" + project);
      url = other;
    },
    evaluate: async () => assert.fail("Unexpected grid access"),
  };
  url = home;
  await assert.rejects(listAssets(project), /does not match flow_project_id/);
  url = home;
  await assert.rejects(downloadAsset("Clip", "/unused/clip-01", "original", project), /does not match flow_project_id/);
});

function setup(params = {}, { quote, missingRadio } = {}) {
  const calls = { quote: 0, start: 0 };
  const locator = {
    first: () => locator,
    locator: () => locator,
    filter: () => locator,
    isVisible: async () => false,
    count: async () => 0,
    click: async () => {},
  };
  page = {
    url: () => `https://flow.google.com/project/${project}`,
    evaluate: async () => [],
    waitForTimeout: async () => {},
    keyboard: { press: async () => {}, type: async () => {} },
    locator: () => locator,
    getByRole(role, { name } = {}) {
      if (role === "radio") {
        return {
          first() { return this; },
          isVisible: async () => String(name) !== missingRadio,
          isChecked: async () => true,
        };
      }
      if (role === "link") {
        return {
          async innerText() {
            calls.quote++;
            if (quote === undefined) throw new Error("Quote link missing");
            return quote;
          },
        };
      }
      if (name === "Select model family") {
        return { innerText: async () => "Nano Banana 2.1", click: async () => {} };
      }
      if (role === "menuitem") {
        return { first: () => ({ waitFor: async () => {} }), allInnerTexts: async () => ["Nano Banana 2.1"] };
      }
      if (name === "Start generation") {
        return {
          isEnabled: async () => true,
          async click() {
            calls.start++;
            throw submitted;
          },
        };
      }
      return { ...locator, getAttribute: async () => "false" };
    },
  };
  return { job: { params: { type: "video", max_credits: 10, prompt: "Test scene", ...params } }, calls };
}

for (const expected_flow_project of [undefined, project]) {
  const mode = expected_flow_project ? "pinned project" : "regular project";

  test(`unreadable video quotes block generation in a ${mode}`, async () => {
    for (const quote of [undefined, "Estimated 7 credits", "9,99 credits", "9007199254740993 credits"]) {
      const { job, calls } = setup({ expected_flow_project }, { quote });
      await assert.rejects(runGeneration(job), /readable credit quote/);
      assert.deepEqual(calls, { quote: 1, start: 0 });
    }
  });

  test(`a quote above the cap blocks generation in a ${mode}`, async () => {
    const { job, calls } = setup({ expected_flow_project, max_credits: 1000 }, { quote: "1,001 credits" });
    await assert.rejects(runGeneration(job), /1001 credits.*above max_credits=1000/);
    assert.equal(calls.start, 0);
  });
}

for (const [setting, value, radio, label] of [
  ["resolution", "720p", "/^720p/", /resolution "720p"/],
  ["duration", 8, "8s", /duration "8s"/],
]) {
  test(`a missing requested ${setting} blocks generation`, async () => {
    const { job, calls } = setup({ [setting]: value }, { quote: "7 credits", missingRadio: radio });
    await assert.rejects(runGeneration(job), label);
    assert.deepEqual(calls, { quote: 0, start: 0 });
  });
}

test("Nano Banana images in regular projects can start without a quote at a zero-credit cap", async () => {
  const { job, calls } = setup({ type: "image", max_credits: 0 });
  await assert.rejects(runGeneration(job), (error) => error === submitted);
  assert.equal(job.credits, 0);
  assert.deepEqual(calls, { quote: 0, start: 1 });
});

test("an image with a pinned project can start with a zero-credit quote", async () => {
  const { job, calls } = setup({ type: "image", max_credits: 0, expected_flow_project: project }, { quote: "0 credits" });
  await assert.rejects(runGeneration(job), (error) => error === submitted);
  assert.equal(job.credits, 0);
  assert.deepEqual(calls, { quote: 1, start: 1 });
});

for (const requireType of [undefined, "1"]) {
  test(`flow_generate scene type with FLOW_REQUIRE_TYPE=${requireType ?? "unset"}`, async () => {
    const key = "FLOW_REQUIRE_TYPE";
    const original = process.env[key];
    if (requireType === undefined) delete process.env[key];
    else process.env[key] = requireType;
    try {
      const { shapes } = await import(`../dist/core.js?require-type=${requireType}`);
      const schema = z.object(shapes.generate);
      const parse = (...scenes) => schema.parse({ project, scenes });
      const scene = { prompt: "Test scene", variants: 1, max_credits: 0 };
      const image = { ...scene, type: "image" };
      const video = { ...scene, type: "video", max_credits: 10 };
      assert.deepEqual(parse(image, video).scenes.map(({ type }) => type), ["image", "video"]);
      if (requireType === "1") {
        assert.throws(() => parse(image, scene), /type is required: image or video/);
      } else {
        assert.equal(parse(scene).scenes[0].type, "video");
      }
    } finally {
      if (original === undefined) delete process.env[key];
      else process.env[key] = original;
    }
  });
}

for (const defaultCredits of [undefined, "0"]) {
  test(`flow_generate uses max_credits default ${defaultCredits ?? "25"} and honors explicit caps`, async () => {
    const key = "FLOW_MAX_CREDITS_DEFAULT";
    const original = process.env[key];
    if (defaultCredits === undefined) delete process.env[key];
    else process.env[key] = defaultCredits;
    try {
      const { shapes } = await import(`../dist/core.js?credit-default=${defaultCredits}`);
      const schema = z.object(shapes.generate);
      const parseScene = (scene) => schema.parse({ project, scenes: [scene] }).scenes[0];
      const scene = parseScene({ prompt: "Test scene" });
      assert.equal(scene.max_credits, defaultCredits === undefined ? 25 : 0);
      for (const max_credits of [0, 10]) {
        assert.equal(parseScene({ prompt: "Test scene", max_credits }).max_credits, max_credits);
      }
      if (defaultCredits === "0") {
        assert.equal(scene.type, "video");
        const { job, calls } = setup(scene, { quote: "10 credits" });
        await assert.rejects(runGeneration(job), /above max_credits=0.*Nothing was generated/);
        assert.deepEqual(calls, { quote: 1, start: 0 });
      }
    } finally {
      if (original === undefined) delete process.env[key];
      else process.env[key] = original;
    }
  });
}

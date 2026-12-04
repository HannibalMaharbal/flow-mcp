import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { z } from "zod";

const home = "https://flow.google.com/";
let page;
mock.module("../dist/chrome.js", {
  namedExports: {
    FLOW_URL: home,
    HOME_DIR: "/unused",
    chromeExecutable: () => assert.fail("Unexpected Chrome launch"),
    getFlowPage: async () => page,
    inEnglish: (url) => url,
  },
});

const { shapes } = await import("../dist/core.js");
const { downloadAsset, listAssets } = await import("../dist/flow.js");

const flow_project_id = "6a3e1011-7d2a-4bb1-8646-aae547296afb";
const projectUrl = home + "project/" + flow_project_id;

for (const [tool, args] of Object.entries({
  assets: {},
  download: { project: "local", assets: ["Clip"] },
})) {
  test(tool + " validates the optional Flow project UUID", () => {
    const schema = z.object(shapes[tool]);
    assert.equal(schema.parse(args).flow_project_id, undefined);
    assert.equal(schema.parse({ ...args, flow_project_id }).flow_project_id, flow_project_id);
    assert.equal(schema.safeParse({ ...args, flow_project_id: "../another-project" }).success, false);
  });
}

test("assets and download report sign-in redirects before accessing the grid", async () => {
  for (const destination of [home + "about", "https://accounts.google.com/v3/signin/identifier"]) {
    for (const run of [listAssets, (id) => downloadAsset("Clip", "/unused/clip", "original", id)]) {
      let url = home;
      page = {
        url: () => url,
        goto: async (target) => {
          assert.equal(target, projectUrl);
          url = destination;
        },
        evaluate: async () => assert.fail("Unexpected grid access"),
      };
      await assert.rejects(run(flow_project_id), {
        message: "Flow ist nicht angemeldet (Hannibal muss sich anmelden)",
      });
    }
  }
});

function mockDownloadGrid(batches, onTile) {
  let url = projectUrl;
  let batch = 0;
  const locator = {
    first: () => locator,
    locator: () => locator,
    filter: () => locator,
    count: async () => 0,
    isVisible: async () => false,
  };
  page = {
    url: () => url,
    evaluate: async (fn, tileIdScript) => {
      if (tileIdScript) return batches[batch].map((name) => ({ name, kind: "video" }));
      if (fn.toString().includes("return el.scrollTop > before")) {
        if (batch + 1 === batches.length) return false;
        batch++;
        return true;
      }
      if (fn.toString().includes("e.scrollTop = 0")) batch = 0;
    },
    waitForTimeout: async () => {},
    keyboard: { press: async () => {} },
    getByRole: () => locator,
    locator(selector) {
      if (selector.startsWith("flow-grid-tile-container")) {
        onTile(selector, batches[batch]);
        url = home + "project/1152013d-21d8-4277-b54a-ca9973b089b6";
      }
      return locator;
    },
  };
}

test("download aborts if the project changes while resolving the tile", async () => {
  mockDownloadGrid([["Clip"]], () => {});
  await assert.rejects(downloadAsset("Clip", "/unused/clip", "original", flow_project_id), /does not match flow_project_id/);
});

test("download prefers a later exact title to earlier prefix matches", async () => {
  mockDownloadGrid([["Clip A", "Clip B"], ["Clip"]], (selector) => {
    assert.match(selector, /aria-label="Clip"/);
  });
  await assert.rejects(downloadAsset("clip", "/unused/clip", "original", flow_project_id), /does not match flow_project_id/);
});

test("download lists ambiguous prefix matches across the virtual grid", async () => {
  mockDownloadGrid([["Clip A"], ["Clip B"]], () => assert.fail("Ambiguous tile selected"));
  await assert.rejects(downloadAsset("Clip", "/unused/clip", "original", flow_project_id), /mehrdeutig.*Clip A, Clip B/);
});

test("download returns to the virtual grid batch containing a unique prefix match", async () => {
  mockDownloadGrid([["Clip A"], ["Other"]], (selector, visible) => {
    assert.match(selector, /aria-label="Clip A"/);
    assert.deepEqual(visible, ["Clip A"]);
  });
  await assert.rejects(downloadAsset("Clip", "/unused/clip", "original", flow_project_id), /does not match flow_project_id/);
});

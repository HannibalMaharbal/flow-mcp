import assert from "node:assert/strict";
import { mock, test } from "node:test";

const home = "https://flow.google.com/";
let page;
mock.module("../dist/chrome.js", {
  namedExports: {
    FLOW_URL: home,
    HOME_DIR: "/unused",
    chromeExecutable: () => assert.fail("Unexpected Chrome launch"),
    getFlowPage: async () => page,
    inEnglish: (url) => url + (url.includes("?") ? "&hl=en" : "?hl=en"),
  },
});

const { openNewProject } = await import("../dist/flow.js");

function fakePage(startUrl, { buttonVisible = true, opens = true } = {}) {
  const log = { clicks: 0, gotos: [] };
  let url = startUrl;
  const button = {
    first: () => button,
    waitFor: async () => { if (!buttonVisible) throw new Error("timeout"); },
    click: async () => { log.clicks++; if (opens) url = home + "project/abc-123"; },
  };
  return {
    log,
    url: () => url,
    goto: async (target) => { log.gotos.push(target); url = home + "?hl=en"; },
    getByRole: (role, opts) => { assert.equal(role, "button"); assert.ok(opts.name.test("add New project")); return button; },
    waitForURL: async () => { if (!opens) throw new Error("timeout"); },
    waitForTimeout: async () => {},
  };
}

test("on the project grid, one click opens a new project", async () => {
  page = fakePage(home + "?hl=en");
  const state = await openNewProject();
  assert.equal(page.log.clicks, 1);
  assert.equal(state.inProject, true);
});

test("from another Flow page it goes to the grid first", async () => {
  page = fakePage(home + "tools/flow");
  await openNewProject();
  assert.equal(page.log.gotos.length, 1);
  assert.equal(page.log.clicks, 1);
});

test("with a project already open it never creates a second one", async () => {
  page = fakePage(home + "project/existing");
  const state = await openNewProject();
  assert.equal(page.log.clicks, 0);
  assert.equal(state.inProject, true);
});

test("signed out: refuses, no click", async () => {
  page = fakePage(home + "about");
  await assert.rejects(openNewProject(), /Not signed in/);
  assert.equal(page.log.clicks, 0);
});

test("missing button and failed open give clear errors", async () => {
  page = fakePage(home + "?hl=en", { buttonVisible: false });
  await assert.rejects(openNewProject(), /New project/);
  page = fakePage(home + "?hl=en", { opens: false });
  await assert.rejects(openNewProject(), /did not open a new project/);
});

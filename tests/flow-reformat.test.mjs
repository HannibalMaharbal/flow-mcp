import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { buildFilterGraph, buildFollowCropExpr, reformatPreview, reformatVertical } from "../dist/reformat.js";

test("buildFilterGraph builds centre, follow, and blurred 9:16 graphs", () => {
  const centre = buildFilterGraph("centre", 1080, 1920);
  assert.match(centre, /scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,setsar=1\[v\]/);

  const follow = buildFilterGraph("follow", 1080, 1920, "120");
  assert.match(follow, /crop=1080:1920:x='120':y=0,setsar=1\[v\]/);

  const expr = buildFollowCropExpr([{ t: 0, x: 10 }, { t: 1, x: 110 }]);
  assert.match(expr, /^if\(lt\(t,1\.00\),10\+\(100\)\*\(t-0\.00\)\/1\.00,110\)$/);

  const blurred = buildFilterGraph("blurred", 1080, 1920);
  assert.match(blurred, /\[0:v\]split=2\[bg\]\[fg\]/);
  assert.match(blurred, /boxblur=24:4/);
  assert.match(blurred, /overlay=\(W-w\)\/2:\(H-h\)\/2:shortest=1\[v\]/);
});

test("reformatVertical rejects missing input and odd target dimensions", async () => {
  await assert.rejects(
    reformatVertical({ video: "/nonexistent/clip.mp4", output: "/tmp/out.mp4", mode: "blurred" }),
    /Video file not found/,
  );

  const dir = mkdtempSync(join(tmpdir(), "flow-reformat-err-"));
  try {
    const src = join(dir, "in.mp4");
    execFileSync("ffmpeg", ["-y", "-f", "lavfi", "-i", "color=c=blue:s=320x180:d=0.2", src], { stdio: "ignore" });
    await assert.rejects(
      reformatVertical({ video: src, output: join(dir, "out.mp4"), mode: "centre", width: 107, height: 192 }),
      /positive even integers/,
    );
    await assert.rejects(
      reformatVertical({ video: src, output: src, mode: "centre", width: 108, height: 192 }),
      /Output path must differ/,
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("reformatVertical converts 16:9 clip to 9:16 in blurred and centre modes", async () => {
  const dir = mkdtempSync(join(tmpdir(), "flow-reformat-"));
  try {
    const src = join(dir, "wide.mp4");
    execFileSync(
      "ffmpeg",
      [
        "-y",
        "-f",
        "lavfi",
        "-i",
        "color=c=navy:s=320x180:d=0.3",
        "-f",
        "lavfi",
        "-i",
        "sine=frequency=440:duration=0.3",
        "-c:v",
        "libx264",
        "-pix_fmt",
        "yuv420p",
        "-c:a",
        "aac",
        src,
      ],
      { stdio: "ignore" },
    );

    for (const mode of ["blurred", "centre", "follow"]) {
      const out = join(dir, `vertical-${mode}.mp4`);
      const res = await reformatVertical({ video: src, output: out, mode, width: 108, height: 192 });
      assert.equal(res.path, out);
      assert.equal(res.mode, mode);
      assert.equal(res.width, 108);
      assert.equal(res.height, 192);
      assert.equal(res.source_width, 320);
      assert.equal(res.source_height, 180);
      assert.ok(existsSync(out));

      const probed = JSON.parse(
        execFileSync(
          "ffprobe",
          ["-v", "error", "-show_entries", "stream=codec_type,width,height", "-of", "json", out],
          { encoding: "utf8" },
        ),
      );
      const videoStream = probed.streams.find((s) => s.codec_type === "video");
      const audioStream = probed.streams.find((s) => s.codec_type === "audio");
      assert.equal(videoStream.width, 108);
      assert.equal(videoStream.height, 192);
      assert.ok(audioStream, `expected audio stream in ${mode} output`);
    }

    const preview = await reformatPreview({ video: src, mode: "follow", width: 108, height: 192 });
    assert.ok(preview.dataUrl.startsWith("data:image/jpeg;base64,"));
    assert.equal(preview.mode, "follow");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

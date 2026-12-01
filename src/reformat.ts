import { execFile } from "node:child_process";
import { existsSync, linkSync, mkdirSync, renameSync, rmSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { promisify } from "node:util";

import { FFMPEG_HINT } from "./platform.js";

const run = promisify(execFile);
const FFMPEG = process.env.FLOW_MCP_FFMPEG ?? "ffmpeg";
const FFPROBE = process.env.FLOW_MCP_FFPROBE ?? "ffprobe";

export type ReformatMode = "blurred" | "centre" | "follow";

export interface ReformatOptions {
  video: string;
  output: string;
  mode: ReformatMode;
  width?: number;
  height?: number;
  overwrite?: boolean;
  auto_increment?: boolean;
}

export interface ReformatPreviewOptions {
  video: string;
  mode: ReformatMode;
  width?: number;
  height?: number;
  at_seconds?: number;
}

export interface ReformatResult {
  path: string;
  mode: ReformatMode;
  width: number;
  height: number;
  duration: number;
  source_width: number;
  source_height: number;
}

export interface ReformatPreviewResult {
  dataUrl: string;
  mode: ReformatMode;
  width: number;
  height: number;
  source_width: number;
  source_height: number;
}

interface ProbeInfo {
  width: number;
  height: number;
  duration: number;
  hasAudio: boolean;
}

async function probeVideo(file: string): Promise<ProbeInfo> {
  const { stdout } = await run(FFPROBE, [
    "-v",
    "error",
    "-show_entries",
    "stream=codec_type,width,height:format=duration",
    "-of",
    "json",
    file,
  ]).catch((err: NodeJS.ErrnoException) => {
    if (err.code === "ENOENT") {
      throw new Error(`ffprobe is not installed. Install ffmpeg (${FFMPEG_HINT}).`);
    }
    throw new Error(`"${basename(file)}" is not a readable video file.`);
  });
  const data = JSON.parse(stdout) as {
    streams?: { codec_type?: string; width?: number; height?: number }[];
    format?: { duration?: string };
  };
  const video = data.streams?.find((s) => s.codec_type === "video");
  if (!video?.width || !video.height) {
    throw new Error(`"${basename(file)}" has no video stream.`);
  }
  return {
    width: video.width,
    height: video.height,
    duration: Number(data.format?.duration ?? 0),
    hasAudio: Boolean(data.streams?.some((s) => s.codec_type === "audio")),
  };
}

const SAMPLE_W = 160;
const SAMPLE_H = 90;
const SAMPLE_FPS = 2;

/**
 * Sample low-res grayscale frames via ffmpeg and return smoothed horizontal subject centers in [0, 1].
 */
export async function detectSubjectCenters(file: string): Promise<number[]> {
  const { stdout } = await run(
    FFMPEG,
    [
      "-v",
      "error",
      "-i",
      file,
      "-vf",
      `fps=${SAMPLE_FPS},scale=${SAMPLE_W}:${SAMPLE_H}`,
      "-f",
      "rawvideo",
      "-pix_fmt",
      "gray",
      "pipe:1",
    ],
    { encoding: "buffer", maxBuffer: 32 * 1024 * 1024 },
  );

  const frameSize = SAMPLE_W * SAMPLE_H;
  const count = Math.floor(stdout.length / frameSize);
  if (count <= 0) return [0.5];

  const rawCenters: number[] = [];
  for (let f = 0; f < count; f++) {
    const offset = f * frameSize;
    const prevOffset = (f - 1) * frameSize;
    let totalWeight = 0;
    let weightedX = 0;

    for (let x = 1; x < SAMPLE_W; x++) {
      let colEnergy = 0;
      for (let y = 1; y < SAMPLE_H; y++) {
        const idx = offset + y * SAMPLE_W + x;
        const cur = stdout[idx];
        const edge = Math.abs(cur - stdout[idx - 1]) + Math.abs(cur - stdout[idx - SAMPLE_W]);
        const motion = f > 0 ? Math.abs(cur - stdout[prevOffset + y * SAMPLE_W + x]) * 2 : 0;
        colEnergy += edge + motion;
      }
      if (colEnergy > 0) {
        totalWeight += colEnergy;
        weightedX += x * colEnergy;
      }
    }
    const cx = totalWeight > 0 ? weightedX / totalWeight / (SAMPLE_W - 1) : 0.5;
    rawCenters.push(Math.max(0, Math.min(1, cx)));
  }

  // Forward-backward EMA smoothing for jitter-free panning.
  const alpha = 0.35;
  const smooth = [...rawCenters];
  for (let i = 1; i < smooth.length; i++) {
    smooth[i] = alpha * smooth[i] + (1 - alpha) * smooth[i - 1];
  }
  for (let i = smooth.length - 2; i >= 0; i--) {
    smooth[i] = alpha * smooth[i] + (1 - alpha) * smooth[i + 1];
  }
  return smooth;
}

export function buildFollowCropExpr(points: { t: number; x: number }[]): string {
  if (!points.length) return "0";
  const xs = points.map((p) => p.x);
  if (Math.max(...xs) - Math.min(...xs) <= 4) {
    return String(Math.round(xs.reduce((a, b) => a + b, 0) / xs.length));
  }
  // Downsample to <= 24 keyframes so the FFmpeg expression remains compact.
  let kf = points;
  if (kf.length > 24) {
    const step = (kf.length - 1) / 23;
    kf = Array.from({ length: 24 }, (_, i) => points[Math.round(i * step)]);
  }
  let expr = String(Math.round(kf[kf.length - 1].x));
  for (let i = kf.length - 2; i >= 0; i--) {
    const p0 = kf[i];
    const p1 = kf[i + 1];
    const dt = Math.max(0.01, p1.t - p0.t);
    const x0 = Math.round(p0.x);
    const dx = Math.round(p1.x - p0.x);
    const seg = dx === 0 ? `${x0}` : `${x0}+(${dx})*(t-${p0.t.toFixed(2)})/${dt.toFixed(2)}`;
    expr = `if(lt(t,${p1.t.toFixed(2)}),${seg},${expr})`;
  }
  return expr;
}

export function buildFilterGraph(mode: ReformatMode, width: number, height: number, followXExpr?: string): string {
  if (mode === "centre") {
    return `[0:v]scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height},setsar=1[v]`;
  }
  if (mode === "follow") {
    const xExpr = followXExpr ?? `(iw-${width})/2`;
    return `[0:v]scale=-2:${height}:force_original_aspect_ratio=increase,scale='max(iw,${width})':${height},crop=${width}:${height}:x='${xExpr}':y=0,setsar=1[v]`;
  }
  return [
    `[0:v]split=2[bg][fg]`,
    `[bg]scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height},boxblur=24:4,eq=brightness=-0.06,setsar=1[bg_out]`,
    `[fg]scale=${width}:${height}:force_original_aspect_ratio=decrease,setsar=1[fg_out]`,
    `[bg_out][fg_out]overlay=(W-w)/2:(H-h)/2:shortest=1[v]`,
  ].join(";");
}

async function resolveFollowXExpr(file: string, info: ProbeInfo, width: number, height: number, atSeconds?: number): Promise<string> {
  const centers = await detectSubjectCenters(file);
  const scaledW = Math.max(width, Math.round((info.width * height) / info.height));
  const maxX = Math.max(0, scaledW - width);
  const points = centers.map((cx, i) => ({
    t: i / SAMPLE_FPS,
    x: Math.max(0, Math.min(maxX, Math.round(cx * scaledW - width / 2))),
  }));
  if (atSeconds !== undefined && points.length) {
    const idx = Math.min(points.length - 1, Math.max(0, Math.round(atSeconds * SAMPLE_FPS)));
    return String(points[idx].x);
  }
  return buildFollowCropExpr(points);
}

/**
 * Convert a wide video (e.g. 16:9) into a vertical 9:16 MP4 locally via FFmpeg without regenerating in Flow.
 */
export async function reformatVertical(opts: ReformatOptions): Promise<ReformatResult> {
  if (!existsSync(opts.video)) {
    throw new Error(`Video file not found: ${opts.video}`);
  }
  if (resolve(opts.video) === resolve(opts.output)) {
    throw new Error("Output path must differ from input video.");
  }
  if (existsSync(opts.output) && !opts.overwrite && !opts.auto_increment) {
    throw new Error(`Output file already exists: ${opts.output}`);
  }
  const width = opts.width ?? 1080;
  const height = opts.height ?? 1920;
  if (!Number.isInteger(width) || !Number.isInteger(height) || width <= 0 || height <= 0 || width % 2 !== 0 || height % 2 !== 0) {
    throw new Error(`Target dimensions must be positive even integers (got ${width}x${height}).`);
  }

  const info = await probeVideo(opts.video);
  const followExpr = opts.mode === "follow" ? await resolveFollowXExpr(opts.video, info, width, height) : undefined;
  const outDir = dirname(opts.output);
  mkdirSync(outDir, { recursive: true });
  const tmpOut = join(outDir, `.tmp-reformat-${process.pid}-${Date.now()}.mp4`);
  const filter = buildFilterGraph(opts.mode, width, height, followExpr);

  const args = [
    "-y",
    "-i",
    opts.video,
    "-filter_complex",
    filter,
    "-map",
    "[v]",
    ...(info.hasAudio ? ["-map", "0:a", "-c:a", "aac", "-b:a", "192k"] : []),
    "-c:v",
    "libx264",
    "-preset",
    "medium",
    "-crf",
    "18",
    "-pix_fmt",
    "yuv420p",
    "-movflags",
    "+faststart",
    tmpOut,
  ];

  let finalOutput = opts.output;
  try {
    await run(FFMPEG, args, { maxBuffer: 10 * 1024 * 1024 });
    if (opts.overwrite) {
      renameSync(tmpOut, opts.output);
    } else if (opts.auto_increment) {
      const base = opts.output.replace(/\.mp4$/i, "");
      for (let n = 1; ; n++) {
        const candidate = n === 1 ? opts.output : `${base}-${n}.mp4`;
        try {
          linkSync(tmpOut, candidate);
          finalOutput = candidate;
          break;
        } catch (err) {
          if ((err as NodeJS.ErrnoException).code !== "EEXIST") throw err;
        }
      }
      rmSync(tmpOut, { force: true });
    } else {
      linkSync(tmpOut, opts.output);
      rmSync(tmpOut, { force: true });
    }
  } catch (err) {
    rmSync(tmpOut, { force: true });
    const e = err as NodeJS.ErrnoException & { stderr?: string };
    if (e.code === "ENOENT") {
      throw new Error(`ffmpeg is not installed (${FFMPEG_HINT}).`);
    }
    if (e.code === "EEXIST") {
      throw new Error(`Output file already exists: ${opts.output}`);
    }
    throw new Error(`ffmpeg vertical reformat failed: ${(e.stderr ?? String(err)).slice(-500)}`);
  }

  return {
    path: finalOutput,
    mode: opts.mode,
    width,
    height,
    duration: info.duration,
    source_width: info.width,
    source_height: info.height,
  };
}

/**
 * Render a single 9:16 preview frame as a base64 JPEG data URL for Studio.
 */
export async function reformatPreview(opts: ReformatPreviewOptions): Promise<ReformatPreviewResult> {
  if (!existsSync(opts.video)) {
    throw new Error(`Video file not found: ${opts.video}`);
  }
  const width = opts.width ?? 270;
  const height = opts.height ?? 480;
  const info = await probeVideo(opts.video);
  const at = Math.max(0, Math.min(opts.at_seconds ?? info.duration / 2, Math.max(0, info.duration - 0.1)));
  const followExpr = opts.mode === "follow" ? await resolveFollowXExpr(opts.video, info, width, height, at) : undefined;
  const filter = buildFilterGraph(opts.mode, width, height, followExpr);

  const { stdout } = await run(
    FFMPEG,
    [
      "-v",
      "error",
      "-ss",
      at.toFixed(2),
      "-i",
      opts.video,
      "-filter_complex",
      filter,
      "-map",
      "[v]",
      "-frames:v",
      "1",
      "-f",
      "image2",
      "-vcodec",
      "mjpeg",
      "-q:v",
      "4",
      "pipe:1",
    ],
    { encoding: "buffer", maxBuffer: 5 * 1024 * 1024 },
  );

  return {
    dataUrl: `data:image/jpeg;base64,${stdout.toString("base64")}`,
    mode: opts.mode,
    width,
    height,
    source_width: info.width,
    source_height: info.height,
  };
}

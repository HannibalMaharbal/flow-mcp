import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

export type JobStatus = "queued" | "running" | "done" | "failed" | "cancelled";

export interface SceneParams {
  prompt: string;
  type: "video" | "image";
  max_credits: number;
  duration?: 4 | 6 | 8 | 10;
  resolution?: "360p" | "720p";
  model?: string;
  aspect_ratio?: "16:9" | "9:16" | "1:1" | "4:3" | "3:4";
  variants?: number;
  first_frame?: string;
  last_frame?: string;
  reference_images?: string[];
  expected_flow_project?: string;
  chain_from?: string;
  reference_from?: string;
  edit_asset?: string;
  agent_scenes?: string[];
  // The scene number each agent scene is saved as. A retry of scenes 7 and 12 keeps scene-07 and scene-12; without it
  // the numbers run on from file_stem.
  agent_numbers?: number[];
  // Reference images for an agent batch: attached once as ingredients in the agent composer (absolute paths, uploaded
  // once, or "asset:<title>"), with a short name each, plus which of them every scene uses (names, per scene).
  agent_refs?: { image: string; name: string }[];
  agent_scene_refs?: string[][];
  // Flow asset names of agent_refs after upload, so a retry round re-attaches without uploading again.
  agent_ref_assets?: string[];
  continue_from?: string;
  attach?: string[];
  continue_mode?: "exact" | "likeness";
  retries?: number;
  download_quality?: "original" | "upscaled";
  output_dir: string;
  file_stem: string;
}

export interface Job {
  id: string;
  status: JobStatus;
  params: SceneParams;
  files: string[];
  attempts: number;
  credits?: number;
  progress?: string;
  note?: string;
  error?: string;
  recovery_persisted?: boolean;
  // Scene numbers a batch still could not make after all its own retries; flow_retry redoes just these.
  failed_scenes?: number[];
  createdAt: string;
  finishedAt?: string;
}

export type JobRunner = (job: Job) => Promise<string[]>;

// Flow is driven like a careful person would: one generation at a time, with a
// randomised pause between them.
const PAUSE_MIN_MS = Number(process.env.FLOW_MCP_PAUSE_MIN_S ?? 25) * 1000;
const PAUSE_MAX_MS = Number(process.env.FLOW_MCP_PAUSE_MAX_S ?? 70) * 1000;

export class JobQueue {
  private jobs = new Map<string, Job>();
  private working = false;
  private lastFinished = 0;
  pausedReason: string | null = null;

  constructor(private runner: JobRunner, private automationResults?: string, private stateFile?: string) {
    if (this.stateFile) this.loadState();
  }

  enablePersistence(stateFile: string): void {
    this.stateFile = stateFile;
    this.loadState();
  }

  private loadState(): void {
    if (!this.stateFile || !existsSync(this.stateFile)) return;
    try {
      const saved = JSON.parse(readFileSync(this.stateFile, "utf8")) as unknown;
      if (!Array.isArray(saved)) return;
      let dirty = false;
      for (const item of saved) {
        if (!item || typeof item !== "object" || typeof (item as Job).id !== "string" || typeof (item as Job).status !== "string") continue;
        const job = item as Job;
        if (job.params?.expected_flow_project) continue;
        if (job.status === "running" || job.status === "queued") {
          job.status = job.status === "running" ? "failed" : "cancelled";
          job.error = job.error ?? "Studio restarted before job finished; check Flow Assets before retrying.";
          job.finishedAt = job.finishedAt ?? new Date().toISOString();
          dirty = true;
        }
        this.jobs.set(job.id, job);
      }
      if (dirty) this.saveState();
    } catch {
      // Corrupt state file is ignored so startup never blocks.
    }
  }

  private saveState(): void {
    if (!this.stateFile) return;
    try {
      mkdirSync(dirname(this.stateFile), { recursive: true, mode: 0o700 });
      const recent = [...this.jobs.values()].filter((j) => !j.params?.expected_flow_project).slice(-100);
      const temporary = `${this.stateFile}.${randomUUID()}.pending`;
      writeFileSync(temporary, JSON.stringify(recent), { flag: "wx", mode: 0o600 });
      renameSync(temporary, this.stateFile);
    } catch {
      // Non-fatal: in-memory queue continues working.
    }
  }

  add(params: SceneParams): Job {
    const id = randomUUID();
    const job: Job = {
      id: params.expected_flow_project ? id : id.slice(0, 8),
      status: "queued",
      params,
      files: [],
      attempts: 0,
      createdAt: new Date().toISOString(),
    };
    this.jobs.set(job.id, job);
    this.saveState();
    void this.work();
    return job;
  }

  get busy(): boolean {
    return this.list().some((j) => j.status === "running");
  }

  get(id: string): Job | undefined {
    const active = this.jobs.get(id);
    if (active || !this.automationResults || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id)) return active;
    try {
      const result = JSON.parse(readFileSync(join(this.automationResults, `${id}.json`), "utf8")) as Job | null;
      if (result?.id === id && result.params?.expected_flow_project && Array.isArray(result.files)
          && ["done", "failed", "cancelled"].includes(result.status)) return result;
    } catch {
      // An absent or unreadable snapshot stays unknown and cannot enqueue a job.
    }
  }

  private saveAutomationResult(job: Job): void {
    if (!this.automationResults || !job.params.expected_flow_project || job.status === "queued") return;
    try {
      mkdirSync(this.automationResults, { recursive: true, mode: 0o700 });
      const file = join(this.automationResults, `${job.id}.json`);
      const temporary = `${file}.${randomUUID()}.pending`;
      writeFileSync(temporary, JSON.stringify({ ...job, recovery_persisted: true }), { flag: "wx", mode: 0o600 });
      renameSync(temporary, file);
      job.recovery_persisted = true;
    } catch {
      job.recovery_persisted = false;
      job.note = [job.note, "Automation result could not be saved for restart recovery."].filter(Boolean).join(" ");
    }
  }

  list(): Job[] {
    return [...this.jobs.values()];
  }

  // Puts a failed or cancelled job back in line with the same settings and file name.
  retry(id: string): Job | undefined {
    const job = this.jobs.get(id);
    if (job && (job.status === "failed" || job.status === "cancelled")) {
      job.status = "queued";
      job.error = undefined;
      job.finishedAt = undefined;
      job.recovery_persisted = undefined;
      this.saveState();
      void this.work();
    }
    return job;
  }

  cancel(id: string): Job | undefined {
    const job = this.jobs.get(id);
    if (job && job.status === "queued") {
      job.status = "cancelled";
      job.finishedAt = new Date().toISOString();
      this.saveAutomationResult(job);
      this.saveState();
    }
    return job;
  }

  private async work(): Promise<void> {
    if (this.working) return;
    this.working = true;
    try {
      for (;;) {
        const job = this.list().find((j) => j.status === "queued");
        if (!job) return;
        if (this.lastFinished) {
          const pause = PAUSE_MIN_MS + Math.random() * (PAUSE_MAX_MS - PAUSE_MIN_MS);
          const remaining = this.lastFinished + pause - Date.now();
          if (remaining > 0) {
            this.pausedReason = `pacing: next generation in ${Math.ceil(remaining / 1000)}s`;
            await new Promise((r) => setTimeout(r, remaining));
            this.pausedReason = null;
          }
        }
        if (job.status !== "queued") continue;
        job.status = "running";
        job.attempts++;
        this.saveState();
        try {
          job.files = await this.runner(job);
          job.status = "done";
          job.error = undefined;
        } catch (err) {
          job.error = err instanceof Error ? err.message : String(err);
          // Failed tiles are already retried inside Flow (its own Retry button); only an agent that produced nothing
          // is re-queued here. Timeouts are never retried automatically: they may still have spent credits.
          const retryable = /agent finished without creating/i.test(job.error);
          job.status = retryable && job.attempts <= (job.params.retries ?? 1) ? "queued" : "failed";
        }
        job.finishedAt = new Date().toISOString();
        this.saveAutomationResult(job);
        this.saveState();
        this.lastFinished = Date.now();
      }
    } finally {
      this.working = false;
    }
  }
}

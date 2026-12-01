export interface DirectorDraftOptions {
  topic: string;
  aspect?: string;
  length?: string;
  voice?: string;
  model?: string;
  host?: string;
  fetchImpl?: typeof fetch;
}

export interface DirectorDraftResult {
  source: "ollama" | "unavailable";
  model?: string;
  shots?: string[];
  voiceover?: string;
  reason?: string;
}

const DEFAULT_HOST = "http://127.0.0.1:11434";
const PREFERRED_MODELS = ["gemma4-oc:32k", "gemma4", "qwen3", "qwen2.5", "llama3", "mistral"];

function sceneCountForLength(length?: string): number {
  if (length === "short") return 3;
  if (length === "long") return 7;
  const secMatch = length?.match(/^(\d+)\s*s$/i);
  if (secMatch) {
    const sec = Number(secMatch[1]);
    if (sec === 60) return 7;
    return Math.max(3, Math.round(sec / 8));
  }
  return 5;
}

async function pickModel(host: string, preferred: string | undefined, fetchFn: typeof fetch): Promise<string | null> {
  if (preferred?.trim()) return preferred.trim();
  const res = await fetchFn(`${host}/api/tags`, { signal: AbortSignal.timeout(3000) });
  if (!res.ok) return null;
  const data = (await res.json()) as { models?: { name?: string }[] };
  const names = (data.models ?? []).map((m) => m.name).filter((n): n is string => Boolean(n));
  if (!names.length) return null;
  for (const pref of PREFERRED_MODELS) {
    const match = names.find((n) => n === pref || n.startsWith(pref));
    if (match) return match;
  }
  return names[0];
}

export function parseDirectorJson(raw: string): { shots: string[]; voiceover: string } | null {
  const cleaned = raw.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
  try {
    const parsed = JSON.parse(cleaned) as { shots?: unknown; voiceover?: unknown };
    if (!Array.isArray(parsed.shots)) return null;
    const shots = parsed.shots.map((s) => (typeof s === "string" ? s.trim() : "")).filter(Boolean);
    if (!shots.length) return null;
    const voiceover = typeof parsed.voiceover === "string" ? parsed.voiceover.trim() : "";
    return { shots, voiceover };
  } catch {
    return null;
  }
}

/**
 * Draft a scene-by-scene storyboard + voiceover using a local Ollama model, with clean fallback when offline.
 */
export async function draftDirectorStoryboard(opts: DirectorDraftOptions): Promise<DirectorDraftResult> {
  const host = (opts.host ?? process.env.FLOW_MCP_OLLAMA_HOST ?? process.env.OLLAMA_HOST ?? DEFAULT_HOST).replace(/\/+$/, "");
  const fetchFn = opts.fetchImpl ?? fetch;
  const count = sceneCountForLength(opts.length);

  try {
    const model = await pickModel(host, opts.model ?? process.env.FLOW_MCP_DIRECTOR_MODEL, fetchFn);
    if (!model) {
      return { source: "unavailable", reason: "No local Ollama model found." };
    }

    const prompt = [
      `You are a film director creating a concise ${count}-scene storyboard for Google Veo (${opts.aspect ?? "16:9"}).`,
      `Topic: ${opts.topic}`,
      `Voice style: ${opts.voice ?? "natural"}`,
      `Return ONLY valid JSON with keys:`,
      `- "shots": array of ${count} vivid English visual video prompts (camera angle, lighting, motion, continuity).`,
      `- "voiceover": a short, natural German voiceover script matching the ${count} scenes.`,
    ].join("\n");

    const res = await fetchFn(`${host}/api/generate`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        model,
        prompt,
        stream: false,
        format: "json",
        options: { temperature: 0.5 },
      }),
      signal: AbortSignal.timeout(25000),
    });

    if (!res.ok) {
      return { source: "unavailable", model, reason: `Ollama HTTP ${res.status}` };
    }
    const payload = (await res.json()) as { response?: string };
    const parsed = parseDirectorJson(payload.response ?? "");
    if (!parsed || parsed.shots.length < count) {
      return { source: "unavailable", model, reason: parsed ? `Ollama returned ${parsed.shots.length} of ${count} requested scenes.` : "Invalid JSON returned by Ollama." };
    }
    return { source: "ollama", model, shots: parsed.shots.slice(0, count), voiceover: parsed.voiceover };
  } catch (err) {
    return {
      source: "unavailable",
      reason: err instanceof Error ? err.message : String(err),
    };
  }
}

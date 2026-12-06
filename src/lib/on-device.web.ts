import { bestAnswer, type Faq } from './faq.ts';
import type { EngineState, Turn } from './on-device';

export type { EngineState, Turn };

// Small open models run in the browser once the free messages are used (owner, Dec 6). The library comes from the
// CDN only when someone opts in, so the app bundle doesn't grow; weights download once and the browser caches them.
const LIB = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/dist/transformers.min.js';
// Common questions are matched by a tiny embedding model (about 23 MB) and answered from the recorded profile.
const EMBED = 'Xenova/all-MiniLM-L6-v2';

// The full engine, Qwen: WebGPU q4 (about 790 MB; q4f16 wrote gibberish on a Windows GPU), else CPU int8 (about 510 MB).
const MODEL = 'onnx-community/Qwen2.5-0.5B-Instruct';
// The light engine when the full one isn't downloaded (owner, Dec 6): SmolLM2-135M int8, about 137 MB. Weaker: in a
// Dec 6 test it strayed from the persona, so the FAQ answers and the two-sentence cut matter more here.
const LIGHT = 'HuggingFaceTB/SmolLM2-135M-Instruct';

export const onDevice = { supported: typeof navigator !== 'undefined' && typeof WebAssembly === 'object', fullMb: '500 to 800', lightMb: '160' };

// A runtime URL import: Metro would otherwise try to bundle it.
const importUrl = new Function('u', 'return import(u)') as (u: string) => Promise<any>;

type Pipe = (input: any, opts: Record<string, unknown>) => Promise<any>;
let lib: Promise<any> | null = null;
let embedder: Promise<Pipe> | null = null;
let writer: Promise<Pipe> | null = null;
let light: Promise<Pipe> | null = null;
let onProgress: ((pct: number) => void) | undefined;
// Download progress over every file of both models.
const files = new Map<string, { loaded: number; total: number }>();

function progress_callback(p: { status: string; name?: string; file?: string; loaded?: number; total?: number }) {
  if (p.status !== 'progress' || !p.file || !p.total) return;
  files.set(`${p.name}/${p.file}`, { loaded: p.loaded ?? 0, total: p.total });
  let loaded = 0;
  let total = 0;
  for (const f of files.values()) {
    loaded += f.loaded;
    total += f.total;
  }
  const pct = Math.floor((loaded / total) * 100);
  onProgress?.(pct);
  if (state.status === 'downloading' && pct !== state.pct) set({ status: 'downloading', pct });
}

// The "chat engine" (both models) as people see it: offered after sign-up, shown in an overlay while it downloads.
// shortcut: a flag remembers the download, so clearing site data without it shows "ready" until the next reply re-downloads.
const READY_KEY = 'wl-chat-engine';
const stored = () => {
  try {
    return localStorage.getItem(READY_KEY) === '1';
  } catch {
    return false;
  }
};
let state: EngineState = { status: stored() ? 'ready' : 'idle', pct: 0 };
const listeners = new Set<() => void>();
function set(next: EngineState) {
  state = next;
  listeners.forEach((l) => l());
}

export const engine = {
  get: () => state,
  subscribe(fn: () => void) {
    listeners.add(fn);
    return () => void listeners.delete(fn);
  },
  /** Downloads both models once; a downloaded engine only loads from the browser cache, without the overlay. */
  async prepare() {
    if (state.status === 'downloading') return;
    const quiet = state.status === 'ready';
    if (!quiet) set({ status: 'downloading', pct: 0 });
    try {
      await Promise.all([ready('embed'), ready('write')]);
      try {
        localStorage.setItem(READY_KEY, '1');
      } catch {}
      if (!quiet) set({ status: 'ready', pct: 100 });
    } catch {
      if (!quiet) set({ status: 'failed', pct: 0 });
    }
  },
};

async function pipe(task: string, model: string, opts: (t: any) => Promise<Record<string, unknown>> | Record<string, unknown>): Promise<Pipe> {
  lib ??= importUrl(LIB);
  const t = await lib.catch((e: unknown) => {
    lib = null;
    throw e;
  });
  return t.pipeline(task, model, { ...(await opts(t)), progress_callback });
}

async function writerOpts() {
  const gpu = (navigator as any).gpu;
  const webgpu = !!gpu && !!(await gpu.requestAdapter().catch(() => null));
  return { device: webgpu ? 'webgpu' : 'wasm', dtype: webgpu ? 'q4' : 'int8' };
}

/** Loads once; a failed download can be tried again. */
async function ready(slot: 'embed' | 'write' | 'light'): Promise<Pipe> {
  const p =
    slot === 'embed'
      ? (embedder ??= pipe('feature-extraction', EMBED, () => ({ dtype: 'q8' })))
      : slot === 'write'
        ? (writer ??= pipe('text-generation', MODEL, writerOpts))
        : (light ??= pipe('text-generation', LIGHT, () => ({ device: 'wasm', dtype: 'int8' })));
  try {
    return await p;
  } catch (e) {
    if (slot === 'embed') embedder = null;
    else if (slot === 'write') writer = null;
    else light = null;
    throw e;
  }
}

const vectorCache = new WeakMap<Faq[], Promise<number[][][]>>();

async function faqReply(text: string, faq: Faq[]) {
  if (!faq.length) return null;
  const embed = await ready('embed');
  const vec = async (s: string[]) => (await embed(s, { pooling: 'mean', normalize: true })).tolist() as number[][];
  let vectors = vectorCache.get(faq);
  if (!vectors) vectorCache.set(faq, (vectors = Promise.all(faq.map((f) => vec(f.questions)))));
  const [asked] = await vec([text]);
  return bestAnswer(asked, faq, await vectors);
}

/** Their reply, written on this device: a recorded fact when the question is a common one, else the full engine
 * when downloaded, or the light one.
 * `progress` reports the one-time download in percent. */
export async function deviceReply(system: string, turns: Turn[], progress?: (pct: number) => void, faq: Faq[] = []): Promise<string> {
  onProgress = progress;
  try {
    // A failed embedding model shouldn't stop the chat: the writer still answers.
    const fact = await faqReply(turns.at(-1)?.text ?? '', faq).catch(() => null);
    if (fact) return fact;
    const full = state.status === 'ready';
    const generate = await ready(full ? 'write' : 'light');
    onProgress = undefined;
    const messages = [{ role: 'system', content: system }, ...turns.map((t) => ({ role: t.role, content: t.text }))];
    // The light model loops without a repetition penalty.
    const out = await generate(messages, full ? { max_new_tokens: 90, do_sample: false } : { max_new_tokens: 60, do_sample: false, repetition_penalty: 1.3 });
    const said = out?.[0]?.generated_text;
    return chatLength(String(Array.isArray(said) ? (said.at(-1)?.content ?? '') : (said ?? '')));
  } finally {
    onProgress = undefined;
  }
}

/** A small model rambles past the asked length: keep the first two sentences, never half a sentence when a whole one exists. */
export function chatLength(text: string) {
  const t = text.trim();
  const sentences = t.match(/[^.!?]+[.!?]+["”’)]*/g);
  return sentences ? sentences.slice(0, 2).join('').trim() : t;
}

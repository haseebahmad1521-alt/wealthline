import { bestAnswer, type Faq } from './faq.ts';
import type { Turn } from './on-device';

export type { Turn };

// Small open models run in the browser once the free messages are used (owner, Dec 6). The library comes from the
// CDN only when someone opts in, so the app bundle doesn't grow; weights download once and the browser caches them.
const LIB = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/dist/transformers.min.js';
// Common questions are matched by a tiny embedding model (about 23 MB) and answered from the recorded profile.
const EMBED = 'Xenova/all-MiniLM-L6-v2';

// Qwen: WebGPU q4 (about 790 MB; q4f16 wrote gibberish on a Windows GPU), else CPU int8 (about 510 MB).
// SmolLM2 135M and 360M were tried for phones (Dec 6): both ignored the persona and made up events.
const MODEL = 'onnx-community/Qwen2.5-0.5B-Instruct';

export const onDevice = { supported: typeof navigator !== 'undefined' && typeof WebAssembly === 'object', sizeMb: '500 to 800' };

// A runtime URL import: Metro would otherwise try to bundle it.
const importUrl = new Function('u', 'return import(u)') as (u: string) => Promise<any>;

type Pipe = (input: any, opts: Record<string, unknown>) => Promise<any>;
let lib: Promise<any> | null = null;
let embedder: Promise<Pipe> | null = null;
let writer: Promise<Pipe> | null = null;
let onProgress: ((pct: number) => void) | undefined;
// Download progress over every file of both models.
const files = new Map<string, { loaded: number; total: number }>();

function progress_callback(p: { status: string; file?: string; loaded?: number; total?: number }) {
  if (p.status !== 'progress' || !p.file || !p.total) return;
  files.set(p.file, { loaded: p.loaded ?? 0, total: p.total });
  let loaded = 0;
  let total = 0;
  for (const f of files.values()) {
    loaded += f.loaded;
    total += f.total;
  }
  onProgress?.(Math.floor((loaded / total) * 100));
}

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
async function ready(slot: 'embed' | 'write'): Promise<Pipe> {
  const p = slot === 'embed' ? (embedder ??= pipe('feature-extraction', EMBED, () => ({ dtype: 'q8' }))) : (writer ??= pipe('text-generation', MODEL, writerOpts));
  try {
    return await p;
  } catch (e) {
    if (slot === 'embed') embedder = null;
    else writer = null;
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

/** Their reply, written on this device: a recorded fact when the question is a common one, else the small model.
 * `progress` reports the one-time download in percent. */
export async function deviceReply(system: string, turns: Turn[], progress?: (pct: number) => void, faq: Faq[] = []): Promise<string> {
  onProgress = progress;
  try {
    // A failed embedding model shouldn't stop the chat: the writer still answers.
    const fact = await faqReply(turns.at(-1)?.text ?? '', faq).catch(() => null);
    if (fact) return fact;
    const generate = await ready('write');
    onProgress = undefined;
    const messages = [{ role: 'system', content: system }, ...turns.map((t) => ({ role: t.role, content: t.text }))];
    const out = await generate(messages, { max_new_tokens: 90, do_sample: false });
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

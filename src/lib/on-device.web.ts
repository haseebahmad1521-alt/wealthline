import type { Turn } from './on-device';

export type { Turn };

// A small open model run in the browser once the free messages are used (owner, Dec 6). The library comes from the
// CDN only when someone opts in, so the app bundle doesn't grow; weights download once and the browser caches them.
const LIB = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/dist/transformers.min.js';
const MODEL = 'onnx-community/Qwen2.5-0.5B-Instruct';

// WebGPU gets q4 weights (about 790 MB; q4f16 wrote gibberish on a Windows GPU, Dec 6); the CPU fallback int8 (about 510 MB).
export const onDevice = { supported: typeof navigator !== 'undefined' && typeof WebAssembly === 'object', sizeMb: '500 to 800' };

// A runtime URL import: Metro would otherwise try to bundle it.
const importUrl = new Function('u', 'return import(u)') as (u: string) => Promise<any>;

type Generator = (messages: { role: string; content: string }[], opts: Record<string, unknown>) => Promise<any>;
let ready: Promise<Generator> | null = null;
let onProgress: ((pct: number) => void) | undefined;

function load(): Promise<Generator> {
  const files = new Map<string, { loaded: number; total: number }>();
  return importUrl(LIB).then(async (t) => {
    const gpu = (navigator as any).gpu;
    const webgpu = !!gpu && !!(await gpu.requestAdapter().catch(() => null));
    return t.pipeline('text-generation', MODEL, {
      device: webgpu ? 'webgpu' : 'wasm',
      dtype: webgpu ? 'q4' : 'int8',
      progress_callback: (p: { status: string; file?: string; loaded?: number; total?: number }) => {
        if (p.status !== 'progress' || !p.file || !p.total) return;
        files.set(p.file, { loaded: p.loaded ?? 0, total: p.total });
        let loaded = 0;
        let total = 0;
        for (const f of files.values()) {
          loaded += f.loaded;
          total += f.total;
        }
        onProgress?.(Math.floor((loaded / total) * 100));
      },
    });
  });
}

/** Their reply, written on this device. `progress` reports the one-time download in percent. */
export async function deviceReply(system: string, turns: Turn[], progress?: (pct: number) => void): Promise<string> {
  onProgress = progress;
  ready ??= load();
  let generate: Generator;
  try {
    generate = await ready;
  } catch (e) {
    ready = null; // a failed download can be tried again
    throw e;
  } finally {
    onProgress = undefined;
  }
  const messages = [{ role: 'system', content: system }, ...turns.map((t) => ({ role: t.role, content: t.text }))];
  const out = await generate(messages, { max_new_tokens: 90, do_sample: false });
  const said = out?.[0]?.generated_text;
  return chatLength(String(Array.isArray(said) ? (said.at(-1)?.content ?? '') : (said ?? '')));
}

/** A small model rambles past the asked length: keep the first two sentences, never half a sentence when a whole one exists. */
export function chatLength(text: string) {
  const t = text.trim();
  const sentences = t.match(/[^.!?]+[.!?]+["”’)]*/g);
  return sentences ? sentences.slice(0, 2).join('').trim() : t;
}

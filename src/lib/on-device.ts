// On-device chat runs only in the web build (transformers.js in the browser); native would need another runtime.
export type Turn = { role: 'user' | 'assistant'; text: string };

export const onDevice = { supported: false, fullMb: '', lightMb: '' };

export type EngineState = { status: 'idle' | 'downloading' | 'ready' | 'failed'; pct: number };
const idle: EngineState = { status: 'idle', pct: 0 };
export const engine = { get: () => idle, subscribe: (_fn: () => void) => () => {}, prepare: async () => {} };

export async function deviceReply(_system: string, _turns: Turn[], _progress?: (pct: number) => void, _faq?: unknown): Promise<string> {
  throw new Error('On-device chat is only in the web app.');
}

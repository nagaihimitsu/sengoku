import { deserialize, serialize } from './strategy';
import type { GameState } from './types';

/**
 * A campaign as a piece of text that can be kept outside the browser: in a file, a note, a message to oneself. Compressed where the browser
 * can do it, plain otherwise; both are read back everywhere the first was possible. The mark in front says which it is.
 */
const PACKED = 'TENKA1.', PLAIN = 'TENKA0.';
/** Far more than any campaign needs; whatever is larger was not written here. */
const MOST = 8_000_000;

const toBase64 = (bytes: Uint8Array) => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(s); };
const fromBase64 = (text: string) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
async function through(bytes: Uint8Array, by: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const reader = new Blob([bytes as BlobPart]).stream().pipeThrough(by as ReadableWritablePair<Uint8Array, BufferSource>).getReader(), parts: Uint8Array[] = [];
  let size = 0;
  for (let r = await reader.read(); !r.done; r = await reader.read()) { size += r.value.length; if (size > MOST) { void reader.cancel(); throw new Error('too large'); } parts.push(r.value); }
  const all = new Uint8Array(size); let at = 0;
  for (const p of parts) { all.set(p, at); at += p.length; }
  return all;
}
export async function pack(s: GameState): Promise<string> {
  const bytes = new TextEncoder().encode(serialize(s));
  try { return PACKED + toBase64(await through(bytes, new CompressionStream('gzip'))); } catch { return PLAIN + toBase64(bytes); }
}
/** Null for anything that is not a campaign of this game, or one whose content no longer exists. Line breaks and spaces that crept in on the way do not matter. */
export async function unpack(text: string): Promise<GameState | null> {
  const t = text.trim();
  if (!t || t.length > MOST) return null;
  if (t.startsWith('{')) return deserialize(t);
  const body = t.replace(/\s+/g, ''), mark = [PACKED, PLAIN].find((x) => body.startsWith(x));
  if (!mark) return null;
  try {
    const bytes = fromBase64(body.slice(mark.length));
    return deserialize(new TextDecoder().decode(mark === PACKED ? await through(bytes, new DecompressionStream('gzip')) : bytes));
  } catch { return null; }
}

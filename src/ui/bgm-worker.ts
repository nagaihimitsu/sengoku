import { PIECES, type PieceId } from '../data/music';
import { perform } from './synth';

/** Plays sections of the score into memory, away from the page, so that nothing stutters meanwhile. */
const page = self as unknown as { onmessage: ((e: MessageEvent<{ id: PieceId; section: string }>) => void) | null; postMessage(m: unknown, move: Transferable[]): void };
page.onmessage = ({ data: { id, section } }) => {
  const run = perform(PIECES[id], section); let r = run.next(); while (!r.done) r = run.next();
  page.postMessage(r.value, r.value.map((ear) => ear.buffer as ArrayBuffer));
};

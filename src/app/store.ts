import { newGame } from '../economy/agents';
import { readSave } from '../economy/migrations';
import type { Result, Save } from '../economy/types';
import type { DeviceStorage } from './storage';

const SLOTS = ['save.a', 'save.b'] as const;
const EXPORT_MARK = 'HONEYPOT';

function checksum(text: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
  return (hash >>> 0).toString(16);
}
/** One stored copy: its number, a checksum and the save. */
export const pack = (n: number, save: Save): string => {
  const text = JSON.stringify(save);
  return `${n}.${checksum(`${n}.${text}`)}.${text}`;
};
function unpack(raw: string): { n: number; save: Save | 'damaged' | 'newer' } {
  const [, n, sum, text] = /^(\d+)\.([0-9a-f]+)\.([^]*)$/.exec(raw) ?? [];
  if (!n || checksum(`${n}.${text}`) !== sum) return { n: -1, save: 'damaged' };
  try {
    return { n: Number(n), save: readSave(JSON.parse(text!)) };
  } catch {
    return { n: -1, save: 'damaged' };
  }
}

export interface Store {
  readonly save: Save;
  /** Why the stored game can't be used. Nothing is written until the player imports or starts over. */
  readonly problem: 'damaged' | 'newer' | null;
  readonly writeFailed: boolean;
  /** Does something to the save, and stores it. A refusal changes nothing. */
  act(change: (save: Save) => Result): Result;
  /** Waits until everything is stored. */
  flush(): Promise<void>;
  exportText(): string;
  /** 'failed' or false: it couldn't be stored, and the game is as it was. */
  importText(text: string): Promise<'ok' | 'damaged' | 'newer' | 'failed'>;
  startOver(seed: number): Promise<boolean>;
}

/** Keeps two copies and always writes over the older one, so one of them is whole at any moment. */
export async function openStore(storage: DeviceStorage, seed: number): Promise<Store> {
  const raw = await Promise.all(SLOTS.map((key) => storage.get(key)));
  const found = raw.map((text) => (text === null ? null : unpack(text)));
  const good = found.flatMap((f, slot) => (f && typeof f.save === 'object' ? [{ n: f.n, save: f.save, slot }] : [])).sort((a, b) => b.n - a.n)[0];

  let problem: Store['problem'] = null;
  if (found.some((f) => f?.save === 'newer')) problem = 'newer';
  else if (!good && found.some((f) => f)) problem = 'damaged';
  const broken = raw.filter((_, i) => found[i]?.save === 'damaged');

  let save = problem || !good ? newGame(seed) : good.save;
  let n = Math.max(0, ...found.map((f) => f?.n ?? 0));
  let next = good ? 1 - good.slot : 0;
  let writeFailed = false;
  let waiting = false;
  let writing: Promise<void> = Promise.resolve();

  const write = (): Promise<void> => {
    if (problem || waiting) return writing;
    waiting = true;
    writing = writing.then(async () => {
      waiting = false;
      try {
        // A damaged copy is kept aside before it is written over.
        if (broken.length) await storage.set('save.broken', broken.join('\n'));
        broken.length = 0;
        await storage.set(SLOTS[next]!, pack(++n, save));
        next = 1 - next;
        writeFailed = false;
      } catch {
        writeFailed = true;
      }
    });
    return writing;
  };
  const replace = async (by: Save): Promise<boolean> => {
    await writing;
    const before = { problem, save };
    try {
      await storage.set('save.replaced', problem ? raw.filter(Boolean).join('\n') : pack(n, save));
    } catch {
      return false;
    }
    problem = null;
    save = by;
    await write();
    // Both copies were unusable. One left behind could win again at the next start.
    if (before.problem && !writeFailed) await write();
    if (writeFailed) ({ problem, save } = before);
    return !writeFailed;
  };

  return {
    get save() { return save; },
    get problem() { return problem; },
    get writeFailed() { return writeFailed; },
    act(change) {
      const result = change(save);
      if (result.ok) {
        save = result.save;
        void write();
      }
      return result;
    },
    flush: () => writing,
    exportText: () => `${EXPORT_MARK}.${pack(n, save)}`,
    async importText(text) {
      const clean = text.trim();
      if (!clean.startsWith(`${EXPORT_MARK}.`)) return 'damaged';
      const read = unpack(clean.slice(EXPORT_MARK.length + 1)).save;
      if (typeof read === 'string') return read;
      return (await replace(read)) ? 'ok' : 'failed';
    },
    startOver: (newSeed) => replace(newGame(newSeed)),
  };
}

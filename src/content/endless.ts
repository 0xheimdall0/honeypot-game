import { random } from '../sim/rng';
import type { EnemyKind, NetworkDef, WaveGroup } from '../sim/types';
import type { Loadout } from '../sim/loadout';
import { ENDLESS } from './balance';
import { NETWORKS } from './networks';

/** A network without an end. The next one opens when the one before has held for long enough. */
export interface Deep {
  id: string;
  name: string;
  line: string;
  network: NetworkDef;
}
export const DEEP: readonly Deep[] = [
  { id: 'undertow', name: 'Downdraft', line: 'Two ways in, and both pull down.', network: NETWORKS.undertow },
  { id: 'crossfire', name: 'Crossfire', line: 'They come from three sides.', network: NETWORKS.crossfire },
  { id: 'longLoop', name: 'Long Loop', line: 'One way in. Many ways round.', network: NETWORKS.longLoop },
];

/** What one enemy takes from a wave's budget, how close they follow each other, and from which wave on they come. */
const PRICE: [EnemyKind, number, number, number][] = [['worm', 2, 1.6, 0], ['drone', 0.8, 0.45, 0], ['trojan', 4, 3, 1], ['ransomware', 5, 4, 3], ['spyware', 3.5, 2.2, 5], ['bomb', 4, 3.2, 7]];
/** Only for those who have met them when the run starts. */
const LATER = { rootkits: ['rootkit', 4.5, 3, 6], spoofers: ['spoofer', 3.2, 2.4, 4] } satisfies Record<string, (typeof PRICE)[number]>;
export interface Guests {
  rootkits?: true;
  spoofers?: true;
}

/** Wave number `n`, from 0. Only the seed decides, so it is the same every time. */
export function waveOf(deep: Deep, seed: number, n: number, guests: Guests = {}): WaveGroup[] {
  const rng = { rng: (seed + n * 7919) | 0 };
  const entries = deep.network.nodes.filter((x) => x.kind === 'entry').map((x) => x.id);
  const entry = (): string => entries[Math.floor(random(rng) * entries.length)]!;
  const ready = [...PRICE, ...(guests.rootkits ? [LATER.rootkits] : []), ...(guests.spoofers ? [LATER.spoofers] : [])].filter(([, , , from]) => n >= from);
  const kinds = Math.min(ready.length, 1 + (n >= 1 ? 1 : 0) + (n >= 6 ? 1 : 0) + (n >= 14 ? 1 : 0));
  const budget = ENDLESS.budget + ENDLESS.more * n;
  const wave: WaveGroup[] = [];
  let room = ENDLESS.most;
  const add = (kind: EnemyKind, wanted: number, gap: number, at: number, from: string): void => {
    const count = Math.min(room, Math.max(1, Math.floor(wanted)));
    if (count < 1) return;
    room -= count;
    wave.push({ at, kind, count, gap: Math.min(gap, 16 / count), entry: from });
  };
  const first = n === 0 ? 5 : 0;
  if (n % 10 === 9) add('collector', n >= 39 ? 2 : 1, 6, first, entry());
  for (let i = 0; i < kinds; i++) {
    const [kind, price, gap] = ready.splice(Math.floor(random(rng) * ready.length), 1)[0]!;
    const at = first + i * 2.5;
    const from = entry();
    const count = ((budget / kinds) * (0.8 + random(rng) * 0.4)) / price;
    add(kind, Math.min(count, ENDLESS.most / kinds), gap, at, from);
    if (kind === 'drone' && count >= 10) add('controller', 1, 1, at + 1.5, from);
    if (kind === 'trojan') add('traffic', Math.min(6, count), 2, at, from);
  }
  return wave;
}

export type ModifierId = 'sharp' | 'plated' | 'far' | 'quick' | 'repair' | 'income' | 'glass' | 'thick' | 'greed' | 'rush' | 'loan' | 'shell';
/** For the rest of one run. `bad` is what it costs. The other fields are what it does: multipliers, or amounts for the Core and Bandwidth. */
export interface Modifier {
  name: string;
  good: string;
  bad?: string;
  agents?: Partial<Record<'damage' | 'hp' | 'range' | 'recharge' | 'shield', number>>;
  tough?: number;
  speed?: number;
  income?: number;
  bandwidth?: number;
  core?: number;
  loot?: number;
}
export const MODIFIERS: Record<ModifierId, Modifier> = {
  sharp: { name: 'Sharper', good: 'Agents do 20% more damage.', agents: { damage: 1.2 } },
  plated: { name: 'Plated', good: 'Agents have 30% more integrity.', agents: { hp: 1.3 } },
  far: { name: 'Far sight', good: 'Agents reach 12% farther.', agents: { range: 1.12 } },
  quick: { name: 'Quick return', good: 'Abilities are ready 20% sooner.', agents: { recharge: 0.8 } },
  repair: { name: 'Repair', good: 'The Core gets back 8 integrity.', core: 8 },
  income: { name: 'Wide line', good: 'Bandwidth comes in 40% faster.', income: 1.4 },
  glass: { name: 'Glass edge', good: 'Agents do 50% more damage.', bad: 'They have 30% less integrity.', agents: { damage: 1.5, hp: 0.7 } },
  thick: { name: 'Thick air', good: 'Enemies are 20% slower.', bad: 'They are 10% tougher.', speed: 0.8, tough: 1.1 },
  greed: { name: 'Greed', good: 'Loot of this run grows by half.', bad: 'Enemies are 15% tougher.', loot: 1.5, tough: 1.15 },
  rush: { name: 'Overdrive', good: 'Abilities are ready 40% sooner.', bad: 'Agents do 15% less damage.', agents: { recharge: 0.6, damage: 0.85 } },
  loan: { name: 'Loan', good: '300 Bandwidth now.', bad: 'It comes in 25% slower from now on.', bandwidth: 300, income: 0.75 },
  shell: { name: 'Hard shell', good: 'Shields are 60% stronger.', bad: 'Agents reach 8% less far.', agents: { shield: 1.6, range: 0.92 } },
} satisfies Record<ModifierId, Modifier & { agents?: Partial<Loadout> }>;
export const MODIFIER_IDS = Object.keys(MODIFIERS) as ModifierId[];

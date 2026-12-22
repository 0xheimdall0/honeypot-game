import { GROWTH, MODULE, SET_BONUS } from '../content/balance';
import { ZONES } from '../content/zones';
import { AGENT_IDS, FAMILIES, newAgent, SAVE_VERSION } from './agents';
import { STATS } from './modules';
import type { BattleState } from '../sim/types';
import type { AgentSave, Module, Save } from './types';

type Data = Record<string, unknown>;
type Steps = Record<number, (save: Data) => Data>;
/** `MIGRATIONS[n]` turns a save of version n into version n + 1. */
export const MIGRATIONS: Steps = {};

export function migrate(data: Data, steps: Steps = MIGRATIONS, target = SAVE_VERSION): Data {
  let save = data;
  for (let v = Number(save['version']); v < target; v++) save = { ...(steps[v]?.(save) ?? save), version: v + 1 };
  return save;
}

const count = (n: unknown, max = Number.MAX_SAFE_INTEGER): boolean => Number.isInteger(n) && (n as number) >= 0 && (n as number) <= max;
const object = (v: unknown): v is Data => typeof v === 'object' && v !== null && !Array.isArray(v);
const slots = (v: unknown): boolean => Array.isArray(v) && v.length === 3 && v.every((id) => id === null || count(id));

function goodAgent(a: AgentSave): boolean {
  return object(a) && count(a.level, GROWTH.maxLevel) && a.level >= 1 && count(a.rank, GROWTH.rankCost.length + 1) && a.rank >= 1 && [null, 'a', 'b'].includes(a.chip)
    && slots(a.modules) && count(a.spentCycles) && count(a.spentFragments) && Array.isArray(a.builds) && a.builds.every((b) => typeof b.name === 'string' && slots(b.modules));
}
const goodExtra = (e: Module['extras'][number]): boolean => object(e) && STATS.includes(e.stat) && Number.isFinite(e.value);
function goodModule(m: Module): boolean {
  return object(m) && count(m.id) && m.set in SET_BONUS && count(m.slot, 2) && count(m.rarity, 3) && STATS.includes(m.main) && count(m.plus, MODULE.maxPlus)
    && count(m.spent) && Array.isArray(m.extras) && m.extras.every(goodExtra);
}

function goodBattle(b: BattleState): boolean {
  return object(b) && object(b.def) && object(b.def.network) && Array.isArray(b.def.waves) && object(b.stats) && [b.agents, b.enemies, b.spawned].every(Array.isArray)
    && count(b.tick) && count(b.wave, b.def.waves.length - 1) && [b.core, b.bandwidth].every(Number.isFinite) && b.phase === 'playing';
}

/** Turns stored data into a save, or says why not. Fills in what later versions of the game added. */
export function readSave(data: unknown): Save | 'damaged' | 'newer' {
  if (!object(data) || !count(data['version'])) return 'damaged';
  if ((data['version'] as number) > SAVE_VERSION) return 'newer';
  const s = migrate(data) as unknown as Save;
  if (!object(s.agents) || !object(s.fragments) || !object(s.zones) || !Array.isArray(s.modules) || !Array.isArray(s.seen)) return 'damaged';
  if (!Number.isInteger(s.rng) || ![s.cycles, s.scrap, s.nextModule].every((n) => count(n))) return 'damaged';
  if (!FAMILIES.every((f) => count(s.fragments[f])) || !s.modules.every(goodModule)) return 'damaged';
  const agents = { ...s.agents };
  for (const id of AGENT_IDS) if (!goodAgent((agents[id] ??= newAgent()))) return 'damaged';
  for (const z of Object.values(s.zones)) if (!object(z) || !count(z.wins) || !count(z.dry) || !Array.isArray(z.stars)) return 'damaged';
  if (s.reroll && !(count(s.reroll.module) && count(s.reroll.index) && goodExtra(s.reroll.offer))) return 'damaged';
  // A battle in a zone that no longer exists can't be finished.
  const battle = object(s.battle) && ZONES.some((z) => z.id === s.battle!.zone) && goodBattle(s.battle.state) ? s.battle : null;
  const reroll = s.reroll && s.modules.find((m) => m.id === s.reroll!.module)?.extras[s.reroll.index] ? s.reroll : null;
  return { ...s, agents, battle, reroll, seen: s.seen.filter((x) => typeof x === 'string') };
}

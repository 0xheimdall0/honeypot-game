import { GROWTH, LOSS_SHARE, MODULE, SET_BONUS } from '../content/balance';
import { VARIANTS } from '../content/variants';
import { DEEP, MODIFIER_IDS, type ModifierId } from '../content/endless';
import { hasZone } from '../content/zones';
import { AGENT_IDS, FAMILIES, newAgent, newGame, SAVE_VERSION } from './agents';
import { nodeOf, slotsOf } from './map';
import { STATS } from './modules';
import type { BattleState } from '../sim/types';
import type { AgentSave, Family, Module, Save } from './types';

type Data = Record<string, unknown>;
type Steps = Record<number, (save: Data) => Data>;
/** `MIGRATIONS[n]` turns a save of version n into version n + 1. */
export const MIGRATIONS: Steps = { 1: toMap, 2: toReturn, 3: toNetwork };

/** What the zones of 0.2.0 paid, for a battle that was still going on. */
const OLD_DROPS: Record<string, Partial<Record<Family, number>>> = { relay1: { hunter: 6 }, relay2: { firewall: 6 }, relay3: { ghost: 6 }, relay4: { crypto: 6 }, relay5: { decoy: 6 }, relay6: { hunter: 3, firewall: 3, crypto: 3 } };
const OLD_WAVES = 8;

/** 0.3.0 put the zones on a map, where agents are found. Whoever played before keeps all five. */
function toMap(save: Data): Data {
  const zones = object(save['zones']) ? save['zones'] : {};
  const won = Object.keys(OLD_DROPS).filter((id) => object(zones[id]) && Number(zones[id]['wins']) > 0);
  const fragments = object(save['fragments']) ? { ...save['fragments'] } : save['fragments'];
  const battle = save['battle'];
  if (object(battle) && object(battle['state']) && object(fragments)) {
    const share = (LOSS_SHARE * Math.min(OLD_WAVES, Math.max(0, Number(battle['state']['wave']) || 0))) / OLD_WAVES;
    for (const [family, amount] of Object.entries(OLD_DROPS[String(battle['zone'])] ?? {})) fragments[family] = Number(fragments[family]) + Math.floor(amount * share);
  }
  return {
    ...save, battle: null, fragments,
    map: { cleared: ['home', ...won], scanned: won.length ? ['home', ...won] : [], uncovered: [], choices: {} },
    found: ['tine', 'lintel', 'vesper', 'hasp', 'murmur'], squad: ['tine', 'lintel', 'vesper'],
  };
}

/** 0.4.0 adds reasons to return. Stars from before are paid once. */
function toReturn(save: Data): Data {
  const zones = object(save['zones']) ? Object.values(save['zones']) : [];
  const stars = zones.flatMap((z) => (object(z) && Array.isArray(z['stars']) ? z['stars'] : [])).filter((x) => x === true).length;
  return { ...save, signals: stars, replays: 0, track: null, variants: { owned: [], worn: {}, dry: 0 }, away: { since: 0 }, run: null, records: {} };
}

/** 0.5.0 brings agents that join later, and remember how far they had grown then. */
function toNetwork(save: Data): Data {
  if (!object(save['agents'])) return save;
  return { ...save, agents: Object.fromEntries(Object.entries(save['agents']).map(([id, a]) => [id, object(a) ? { ...a, joined: { level: 1, rank: 1 } } : a])) };
}

export function migrate(data: Data, steps: Steps = MIGRATIONS, target = SAVE_VERSION): Data {
  let save = data;
  for (let v = Number(save['version']); v < target; v++) save = { ...(steps[v]?.(save) ?? save), version: v + 1 };
  return save;
}

const count = (n: unknown, max = Number.MAX_SAFE_INTEGER): boolean => Number.isInteger(n) && (n as number) >= 0 && (n as number) <= max;
const object = (v: unknown): v is Data => typeof v === 'object' && v !== null && !Array.isArray(v);
const threeSlots = (v: unknown): boolean => Array.isArray(v) && v.length === 3 && v.every((id) => id === null || count(id));

function goodAgent(a: AgentSave): boolean {
  return object(a) && count(a.level, GROWTH.maxLevel) && a.level >= 1 && count(a.rank, GROWTH.rankCost.length + 1) && a.rank >= 1 && object(a.joined) && count(a.joined.level, a.level) && a.joined.level >= 1 && count(a.joined.rank, a.rank) && a.joined.rank >= 1 && [null, 'a', 'b'].includes(a.chip)
    && threeSlots(a.modules) && count(a.spentCycles) && count(a.spentFragments) && Array.isArray(a.builds) && a.builds.every((b) => typeof b.name === 'string' && threeSlots(b.modules));
}
const goodExtra = (e: Module['extras'][number]): boolean => object(e) && STATS.includes(e.stat) && Number.isFinite(e.value);
function goodModule(m: Module): boolean {
  return object(m) && count(m.id) && m.set in SET_BONUS && count(m.slot, 2) && count(m.rarity, 3) && STATS.includes(m.main) && count(m.plus, MODULE.maxPlus)
    && count(m.spent) && Array.isArray(m.extras) && m.extras.every(goodExtra);
}

function goodBattle(b: BattleState, phase: BattleState['phase'] = 'playing'): boolean {
  return object(b) && object(b.def) && object(b.def.network) && Array.isArray(b.def.waves) && object(b.stats) && [b.agents, b.enemies, b.spawned].every(Array.isArray)
    && count(b.tick) && count(b.wave, b.def.waves.length - 1) && [b.core, b.bandwidth].every(Number.isFinite) && b.phase === phase;
}

/** Turns stored data into a save, or says why not. Fills in what later versions of the game added. */
export function readSave(data: unknown): Save | 'damaged' | 'newer' {
  if (!object(data) || !count(data['version'])) return 'damaged';
  if ((data['version'] as number) > SAVE_VERSION) return 'newer';
  const s = migrate(data) as unknown as Save;
  if (!object(s.agents) || !object(s.fragments) || !object(s.zones) || !Array.isArray(s.modules) || !Array.isArray(s.seen)) return 'damaged';
  if (!Number.isInteger(s.rng) || ![s.cycles, s.scrap, s.nextModule, s.signals, s.replays].every((n) => count(n))) return 'damaged';
  if (!FAMILIES.every((f) => count(s.fragments[f])) || !s.modules.every(goodModule)) return 'damaged';
  const agents = { ...s.agents };
  for (const id of AGENT_IDS) if (!goodAgent((agents[id] ??= newAgent()))) return 'damaged';
  for (const z of Object.values(s.zones)) if (!object(z) || !count(z.wins) || !count(z.dry) || !Array.isArray(z.stars)) return 'damaged';
  const { map } = s;
  if (!object(map) || ![map.cleared, map.scanned, map.uncovered, s.found, s.squad].every(Array.isArray) || !object(map.choices)) return 'damaged';
  if (s.reroll && !(count(s.reroll.module) && count(s.reroll.index) && goodExtra(s.reroll.offer))) return 'damaged';
  // A battle in a zone that no longer exists can't be finished.
  const battle = object(s.battle) && hasZone(s.battle.zone) && goodBattle(s.battle.state) ? s.battle : null;
  const reroll = s.reroll && s.modules.find((m) => m.id === s.reroll!.module)?.extras[s.reroll.index] ? s.reroll : null;
  const places = (ids: string[]): string[] => [...new Set(ids)].filter((id) => nodeOf(id));
  const known: Save['map'] = { cleared: places(['home', ...map.cleared]), scanned: places(map.scanned), uncovered: places(map.uncovered), choices: map.choices };
  const fresh = newGame(0);
  const found = [...new Set([...s.found, ...fresh.found])].filter((a) => AGENT_IDS.includes(a));
  const chosen = [...new Set(s.squad)].filter((a) => found.includes(a)).slice(0, slotsOf(known));
  if (!object(s.variants) || !Array.isArray(s.variants.owned) || !object(s.variants.worn) || !count(s.variants.dry)) return 'damaged';
  const owned = [...new Set(s.variants.owned)].filter((v) => v in VARIANTS);
  const worn = Object.fromEntries(Object.entries(s.variants.worn).filter(([a, v]) => owned.includes(v) && VARIANTS[v].agent === a));
  if (!object(s.away) || !count(s.away.since) || !object(s.records)) return 'damaged';
  const records = Object.fromEntries(Object.entries(s.records).filter(([id, r]) => DEEP.some((d) => d.id === id) && object(r) && count(r.wave) && Array.isArray(r.squad)).map(([id, r]) => [id, { wave: r.wave, squad: r.squad.filter((a) => AGENT_IDS.includes(a)) }]));
  const r = s.run;
  const known3 = (list: unknown): boolean => Array.isArray(list) && list.every((m) => MODIFIER_IDS.includes(m as ModifierId));
  const run = object(r) && DEEP.some((d) => d.id === r.network) && Number.isInteger(r.seed) && Number.isFinite(r.loot) && count(r.before) && known3(r.modifiers) && (r.offer === null || (known3(r.offer) && r.offer.length === 3)) && goodBattle(r.state, r.offer ? 'won' : 'playing') ? r : null;
  // A battle with a variant this version doesn't know goes on with the agent's own ability.
  for (const state of [battle?.state, run?.state]) for (const l of Object.values(state?.def.loadouts ?? {})) if (l?.variant && !(l.variant in VARIANTS)) delete l.variant;
  const t = s.track;
  const track = object(t) && found.includes(t.agent) && (t.kind === 'rank' || (t.kind === 'set' && t.set in SET_BONUS)) ? t : null;
  return { ...s, run, records, track, variants: { owned, worn, dry: s.variants.dry }, map: known, found, squad: chosen.length ? chosen : fresh.squad, agents, battle, reroll, seen: s.seen.filter((x) => typeof x === 'string') };
}

import { describe, expect, it } from 'vitest';
import { LEADS, MAP, type MapNode } from '../../../src/content/map';
import { AGENT_IDS, newGame } from '../../../src/economy/agents';
import { ENDING, LAST } from '../../../src/content/story';
import { clear, isVisible, lead, leftOver, neighbours, nodeOf, setSquad, slots, scan, stillHidden, uncover, winNode } from '../../../src/economy/map';
import type { AgentId } from '../../../src/sim/types';
import type { Result, Save } from '../../../src/economy/types';

const get = (r: Result): Save => {
  if (!r.ok) throw new Error(r.reason);
  return r.save;
};
const finish = (s: Save, n: MapNode): Save => (n.kind === 'battle' ? winNode(s, n.id) : get(clear(s, n.id, n.options?.[0])));
/** Does what the lead says until nothing is left. */
function follow(start: Save, max = 200): Save {
  let s = start;
  for (let i = 0; i < max; i++) {
    const next = lead(s);
    if (!next) return s;
    s = next.scan ? get(scan(s, next.id)) : finish(s, nodeOf(next.id)!);
  }
  throw new Error('the lead never ends');
}

describe('the map', () => {
  it('has the places that were planned, each linked and apart from the others', () => {
    const count = (region: number, f: (n: MapNode) => boolean) => MAP.filter((n) => n.region === region && f(n)).length;
    const other = (n: MapNode) => !n.hidden && n.kind !== 'battle' && n.kind !== 'home';
    expect([1, 2, 3, 4, 5].map((r) => [count(r, (n) => n.kind === 'battle'), count(r, other), count(r, (n) => !!n.hidden)])).toEqual([[7, 5, 1], [9, 5, 2], [8, 4, 1], [8, 4, 1], [8, 4, 1]]);
    expect(new Set(MAP.map((n) => n.id)).size).toBe(MAP.length);
    for (const n of MAP) for (const id of n.links) expect(nodeOf(id), id).toBeDefined();
    for (const a of MAP) for (const b of MAP) if (a !== b) expect(Math.hypot(a.x - b.x, a.y - b.y), `${a.id} ${b.id}`).toBeGreaterThanOrEqual(80);
  });
  it('starts with a scan, which shows the first battle', () => {
    const s = newGame(1);
    expect([lead(s), isVisible(s, 'relay1')]).toEqual([{ id: 'home', scan: true }, false]);
    const after = get(scan(s, 'home'));
    expect([lead(after), isVisible(after, 'relay1'), isVisible(after, 'relay2')]).toEqual([{ id: 'relay1', scan: false }, true, false]);
  });
  it('the lead goes through everything that is not hidden, and needs no secret', () => {
    const s = follow(newGame(1));
    expect(MAP.filter((n) => !s.map.cleared.includes(n.id)).map((n) => n.id).sort()).toEqual(MAP.filter((n) => n.hidden).map((n) => n.id).sort());
    expect(LEADS.every((id) => s.map.cleared.includes(id))).toBe(true);
    expect([...s.found].sort()).toEqual(AGENT_IDS.filter((a) => ['tine', 'lintel'].includes(a) || MAP.some((n) => n.agent === a)).sort());
  });
  it('the lead can be finished from wherever a wandering player gets to', () => {
    for (let game = 0; game < 60; game++) {
      let s = newGame(1);
      let r = game * 7919 + 1;
      const pick = <T>(list: T[]): T | undefined => list[(r = (r * 48271) % 2147483647) % list.length];
      for (let i = 0; i < game; i++) {
        const n = pick(MAP.filter((n) => isVisible(s, n.id)))!;
        s = !s.map.cleared.includes(n.id) ? finish(s, n) : ((x) => (x.ok ? x.save : s))(scan(s, n.id));
        const odd = pick(MAP.filter((n) => n.hidden));
        const found = uncover(s, odd!.id);
        if (found.ok) s = found.save;
      }
      const { cleared } = follow(s).map;
      expect(LEADS.every((id) => cleared.includes(id))).toBe(true);
    }
  });
  it('finds each agent before the battles behind it can be seen', () => {
    for (const [agent, behind] of [['vesper', 'relay3'], ['hasp', 'relay4'], ['murmur', 'relay5'], ['sleet', 'glass2'], ['cinder', 'glass4'], ['moth', 'glass5'], ['rime', 'glass7'], ['foil', 'drain2'], ['eddy', 'drain4'], ['splice', 'drain5'], ['bollard', 'drain7'], ['plumb', 'keep2'], ['wick', 'keep4']] as const) {
      const place = MAP.find((n) => n.agent === agent)!;
      expect(neighbours(behind).map((n) => n.id)).toContain(place.id);
      // Without that place, nothing leads to the battle.
      const reached = new Set(['home']);
      for (let grew = true; grew;) {
        grew = false;
        for (const id of reached) for (const n of neighbours(id)) if (n.id !== place.id && !reached.has(n.id)) grew = !!reached.add(n.id);
      }
      expect(reached.has(behind)).toBe(false);
    }
  });
});

describe('actions on the map', () => {
  const open = get(scan(newGame(1), 'home'));
  it('refuses what is dark, not cleared yet, or a battle not won', () => {
    expect(scan(open, 'relay2')).toEqual({ ok: false, reason: 'dark' });
    expect(scan(open, 'relay1')).toEqual({ ok: false, reason: 'notCleared' });
    expect(clear(open, 'relay1')).toEqual({ ok: false, reason: 'notCleared' });
    expect(clear(open, 'lamp')).toEqual({ ok: false, reason: 'dark' });
    expect(clear(open, 'nowhere')).toEqual({ ok: false, reason: 'dark' });
  });
  it('a second time changes nothing and pays nothing', () => {
    expect(scan(open, 'home')).toEqual({ ok: false, reason: 'done' });
    const near = get(scan(winNode(open, 'relay1'), 'relay1'));
    const once = get(clear(near, 'sorting'));
    expect(once.cycles - near.cycles).toBe(nodeOf('sorting')!.reward!.cycles);
    expect(clear(once, 'sorting')).toEqual({ ok: false, reason: 'done' });
    expect(winNode(winNode(open, 'relay1'), 'relay1')).toEqual(winNode(open, 'relay1'));
  });
  it('goes on from a game where everything so far was done', () => {
    const old = MAP.filter((n) => n.region < 3).map((n) => n.id);
    // The last place of 0.4.0 had nothing behind it, so nobody was asked to look around there. Some did.
    for (const scanned of [old.filter((id) => id !== 'cold9'), old]) {
      const s: Save = { ...newGame(1), found: [...AGENT_IDS].slice(0, 5), map: { cleared: old, scanned, uncovered: ['well', 'six', 'chair'], choices: { stray: 'free' } } };
      expect(lead(s)).toEqual(scanned === old ? { id: 'glass1', scan: false } : { id: 'cold9', scan: true });
      const end = follow(s);
      expect(LEADS.every((id) => end.map.cleared.includes(id))).toBe(true);
      expect(end.found).toHaveLength(15);
    }
  });
  it('a choice needs one of its answers, and is remembered', () => {
    const s: Save = { ...open, map: { ...open.map, scanned: ['home', 'relay4'], cleared: ['home', 'relay4'] } };
    expect(clear(s, 'stray')).toEqual({ ok: false, reason: 'missing' });
    expect(clear(s, 'stray', 'toString')).toEqual({ ok: false, reason: 'missing' });
    expect(get(clear(s, 'stray', 'free')).map.choices).toEqual({ stray: 'free' });
  });
  it('an agent that is found joins, when there is room in the squad', () => {
    const s: Save = { ...open, map: { ...open.map, scanned: ['home', 'relay2', 'relay3'], cleared: ['home', 'relay2', 'relay3'] } };
    const three = get(clear(s, 'lamp'));
    expect([three.found, three.squad]).toEqual([['tine', 'lintel', 'vesper'], ['tine', 'lintel', 'vesper']]);
    const four = get(clear(three, 'cage'));
    expect([four.found.length, four.squad]).toEqual([4, ['tine', 'lintel', 'vesper']]);
  });
  it('hidden places appear only in their own way, and count until then', () => {
    let s = follow(newGame(1));
    expect([stillHidden(s, 1), stillHidden(s, 2)]).toEqual([1, 2]);
    for (const id of ['well', 'six']) {
      expect(isVisible(s, id)).toBe(false);
      s = get(uncover(s, id));
      expect(isVisible(s, id)).toBe(true);
    }
    s = get(scan(s, 'noreply')); // the lead scans places with nothing behind them only when asked
    expect(isVisible(s, 'chair')).toBe(false);
    s = get(scan(s, 'noreply'));
    expect(isVisible(s, 'chair')).toBe(true);
    expect([stillHidden(s, 1), stillHidden(s, 2)]).toEqual([0, 0]);
    expect(uncover(open, 'well')).toEqual({ ok: false, reason: 'dark' });
    expect(uncover(s, 'relay1')).toEqual({ ok: false, reason: 'dark' });
  });
});

describe('after the last page', () => {
  const end = follow(newGame(1));
  it('nothing leads on, and what is still open is counted', () => {
    expect(lead(end)).toBeNull();
    expect(leftOver(end)).toEqual({ stars: 40 * 3, hidden: MAP.filter((n) => n.hidden).length });
    const some: Save = { ...end, zones: { relay1: { wins: 2, stars: [true, true, true], dry: 0 }, relay2: { wins: 1, stars: [true, false, false], dry: 0 } }, map: { ...end.map, cleared: [...end.map.cleared, 'well'] } };
    expect(leftOver(some)).toEqual({ stars: 40 * 3 - 4, hidden: MAP.filter((n) => n.hidden).length - 1 });
  });
  it('someone who finished 0.6.0 goes on from its last battle', () => {
    const before = MAP.filter((n) => n.region < 5 && !n.hidden).map((n) => n.id);
    const old: Save = { ...end, map: { ...end.map, cleared: before, scanned: before.filter((id) => id !== 'drain8') } };
    expect(lead(old)).toEqual({ id: 'drain8', scan: true });
    expect(lead(follow(old))).toBeNull();
  });
  it('each answer has its last page, and it stays the answer that was given', () => {
    for (const option of nodeOf(LAST)!.options!) expect(ENDING[option]!.lines.length).toBeGreaterThan(0);
    expect(LEADS.at(-1)).toBe(LAST);
    expect(clear(end, LAST, nodeOf(LAST)!.options![1])).toEqual({ ok: false, reason: 'done' });
  });
});

describe('the squad', () => {
  const all: Save = { ...newGame(1), found: [...AGENT_IDS] };
  it('has a sixth place in region 3', () => {
    expect(slots(['relay7', 'cold5', 'glass4'].reduce(winNode, all))).toBe(6);
  });
  it('has 3 places, then 4, then 5', () => {
    expect(slots(all)).toBe(3);
    expect(slots(winNode(all, 'relay7'))).toBe(4);
    expect(slots(winNode(winNode(all, 'relay7'), 'cold5'))).toBe(5);
  });
  it('takes only agents that were found, each once, and never none or too many', () => {
    expect(get(setSquad(all, ['hasp', 'murmur'])).squad).toEqual(['hasp', 'murmur']);
    expect(setSquad(all, [])).toEqual({ ok: false, reason: 'notEmpty' });
    expect(setSquad(all, ['tine', 'tine'])).toEqual({ ok: false, reason: 'missing' });
    expect(setSquad(newGame(1), ['tine', 'hasp'])).toEqual({ ok: false, reason: 'missing' });
    const gap: AgentId[] = ['tine'];
    gap[2] = 'hasp';
    expect(setSquad(all, gap)).toEqual({ ok: false, reason: 'missing' });
    expect(setSquad(all, ['tine', 'hasp', 'lintel', 'vesper'])).toEqual({ ok: false, reason: 'noPlace' });
  });
});

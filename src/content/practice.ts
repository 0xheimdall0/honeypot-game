import type { PracticeDef } from '../sim/practice';
import type { AgentId, BattleDef, BattleState } from '../sim/types';

/** The order in which the agents are met. */
export const MEETING_ORDER: readonly AgentId[] = ['tine', 'lintel', 'vesper', 'murmur', 'hasp'];

/** One cable from the entry to the Core, with a socket on the way and one on each side. */
const field = (agents: AgentId[]): BattleDef => ({
  agents,
  network: {
    id: 'practice',
    nodes: [
      { id: 'in', x: 180, y: 10, kind: 'entry' },
      { id: 'r', x: 180, y: 140, kind: 'relay' },
      { id: 'left', x: 80, y: 215, kind: 'socket' },
      { id: 'right', x: 280, y: 215, kind: 'socket' },
      { id: 'm', x: 180, y: 285, kind: 'socket' },
      { id: 'core', x: 180, y: 436, kind: 'core' },
    ],
    cables: [['in', 'r'], ['r', 'm'], ['m', 'core'], ['r', 'left'], ['r', 'right']],
  },
  // Nothing comes by itself. The steps send the enemies.
  waves: [[{ at: 99999, kind: 'traffic', count: 1, gap: 1, entry: 'in' }]],
});
const IN = 0, DOWN = 1, HOME = 2;
const clear = (s: BattleState): boolean => s.enemies.every((e) => e.kind === 'traffic');
const place = (agent: AgentId, node: string, at: [number, number], name: string) =>
  ({ order: 'deploy' as const, agent, at, good: (s: BattleState) => s.agents.some((a) => a.id === agent && a.node === node), again: `Drop ${name} on the pulsing socket.` });

export const PRACTICE: Record<AgentId, PracticeDef> = {
  tine: {
    battle: field(['tine']),
    placed: [],
    steps: [
      { say: 'This is Tine, your hunter. Drag it to the pulsing socket.', ask: place('tine', 'm', [180, 285], 'Tine') },
      { say: 'Tine fires strong shots at the toughest enemy it can reach.', send: [['ransomware', IN, [115]]], until: clear },
      { say: 'A swarm is too many targets for single shots.', send: [['drone', IN, [0, 9, 18, 27, 36, 45, 54, 63, 72, 81]]], most: 2 },
      {
        say: 'Drag Tine’s button to aim Lance through the swarm, then let go.',
        ask: { order: 'ability', agent: 'tine', at: [180, 90], good: (_, events) => events.filter((e) => e.type === 'killed').length >= 6, again: 'Not enough in the line. Aim straight along the cable.' },
      },
      { say: 'Lance hits everything in its line. It recharges by itself.', until: (s, seconds) => seconds > 2.5 && clear(s), most: 5 },
    ],
  },
  lintel: {
    battle: field(['lintel', 'tine']),
    placed: [['tine', 'right']],
    steps: [
      { say: 'This is Lintel, your firewall. Put it in the enemies’ way.', ask: place('lintel', 'm', [180, 285], 'Lintel') },
      { say: 'Lintel holds up to 3 enemies in place, so Tine can shoot them.', send: [['worm', DOWN, [70, 90, 110]]], until: clear },
      { say: 'More are coming than Lintel can hold.', send: [['worm', IN, [40, 55, 70, 85, 100, 115]]], most: 1 },
      {
        say: 'Drag Lintel’s button to the pulsing cable to Seal it.',
        ask: { order: 'ability', agent: 'lintel', at: [180, 212], good: (s) => s.seals.some((x) => x.cable === DOWN), again: 'Seal the cable just above Lintel.' },
      },
      { say: 'Nothing passes a sealed cable for 4 seconds. More time to shoot.', until: clear, most: 11 },
    ],
  },
  vesper: {
    battle: field(['vesper', 'tine']),
    placed: [['tine', 'right']],
    steps: [
      { say: 'This is Vesper, your ghost. Drag it to the pulsing socket.', ask: place('vesper', 'left', [80, 215], 'Vesper') },
      { say: 'Harmless traffic. But a Trojan can look just like it.', send: [['traffic', IN, [48, 62, 90, 104]], ['trojan', IN, [76]]], most: 3 },
      {
        say: 'Tine can’t see the Trojan. Drag Vesper’s button to Sweep them all.',
        ask: { order: 'ability', agent: 'vesper', at: [180, 165], good: (_, events) => events.some((e) => e.type === 'revealed'), again: 'Nothing found there. Sweep the moving dots.' },
      },
      { say: 'Found. It’s marked too, so every hit does 30% more damage.', until: clear, most: 9 },
    ],
  },
  murmur: {
    battle: field(['murmur', 'tine']),
    placed: [['tine', 'right']],
    steps: [
      { say: 'This is Murmur, your decoy. Drag it to the pulsing socket.', ask: place('murmur', 'left', [80, 215], 'Murmur') },
      { say: 'These worms got past Tine and are close to the Core.', send: [['worm', HOME, [10, 26, 42]]], most: 1.5 },
      {
        say: 'Drag Murmur’s button to the pulsing point to place an Echo there.',
        ask: { order: 'ability', agent: 'murmur', at: [180, 140], good: (s) => ['r', 'left', 'right'].includes(s.echo?.node ?? ''), again: 'Place the Echo above Tine, so they turn around.' },
      },
      { say: 'They take the Echo for your Core, and walk back past Tine.', until: clear, most: 12 },
    ],
  },
  hasp: {
    battle: field(['hasp', 'tine']),
    placed: [['tine', 'm']],
    steps: [
      { say: 'This is Hasp, your crypto. Drag it to the pulsing socket.', ask: place('hasp', 'right', [280, 215], 'Hasp') },
      { say: 'Ransomware locks the first agent it meets.', send: [['ransomware', DOWN, [105]]], until: (s, seconds) => seconds > 1 && s.agents.some((a) => a.lockedBy) },
      {
        say: 'Tine can’t shoot. Drag Hasp’s button to Tine to Unlock it.',
        ask: { order: 'ability', agent: 'hasp', at: [180, 285], good: (_, events) => events.some((e) => e.type === 'freed'), again: 'Aim at Tine, the agent in the cage.' },
      },
      { say: 'Free, and shielded. Hasp also slows every enemy near it.', until: clear, most: 9 },
    ],
  },
};

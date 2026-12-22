import { distance } from '../sim/graph';
import { ABILITY, LAMP } from './balance';
import type { PracticeDef } from '../sim/practice';
import type { AgentId, BattleDef, BattleState } from '../sim/types';

/** The order in which the agents are met. */
export const MEETING_ORDER: readonly AgentId[] = ['tine', 'lintel', 'vesper', 'murmur', 'hasp', 'sleet', 'cinder', 'moth', 'rime', 'foil', 'eddy', 'splice', 'bollard', 'plumb', 'wick'];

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
const within = (s: BattleState, at: { x: number; y: number } | undefined, reach: number): number => s.enemies.filter((e) => at && distance(at.x, at.y, e.x, e.y) <= reach).length;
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
  sleet: {
    battle: field(['sleet']),
    placed: [],
    steps: [
      { say: 'This is Sleet, a hunter for swarms. Drag it to the pulsing socket.', ask: place('sleet', 'm', [180, 285], 'Sleet') },
      { say: 'Sleet shoots at the three nearest enemies at once.', send: [['drone', IN, [70, 80, 90, 100, 110, 120]]], until: clear },
      { say: 'These worms are too many for light shots.', send: [['worm', IN, [40, 48, 56, 64, 72, 80, 88, 96]]], most: 1 },
      {
        say: 'Drag Sleet’s button onto the worms to let it Hail there.',
        ask: { order: 'ability', agent: 'sleet', at: [180, 118], good: (s) => within(s, s.storms?.at(-1), ABILITY.hailRadius) >= 6, again: 'Place the Hail on the middle of the group.' },
      },
      { say: 'Hail hits everything inside for 3 seconds. Aim a little ahead.', until: clear, most: 12 },
    ],
  },
  cinder: {
    battle: field(['cinder', 'tine']),
    placed: [['tine', 'left']],
    steps: [
      { say: 'This is Cinder, a firewall made of fire. Put it on the pulsing socket.', ask: place('cinder', 'm', [180, 285], 'Cinder') },
      { say: 'Cinder burns everything on the cables next to it. It holds nobody.', send: [['drone', DOWN, [30, 45, 60, 75, 90, 105]]], until: clear },
      { say: 'More are coming, and they are tougher.', send: [['worm', IN, [92, 100, 108, 116, 124]]], most: 0.5 },
      {
        say: 'Drag Cinder’s button to the pulsing cable to set it on fire.',
        ask: { order: 'ability', agent: 'cinder', at: [180, 212], good: (s) => s.burns?.some((b) => b.cable === DOWN) ?? false, again: 'Set the cable just above Cinder on fire.' },
      },
      { say: 'Flare burns the whole cable for 5 seconds. Everyone on it gets hurt.', until: clear, most: 12 },
    ],
  },
  moth: {
    battle: field(['moth', 'tine']),
    placed: [['tine', 'm']],
    steps: [
      { say: 'A cable trembles. Something is there, and Tine can’t see it. Bring Moth.', send: [['rootkit', IN, [40]]], ask: place('moth', 'left', [80, 215], 'Moth') },
      { say: 'A Rootkit. Ghosts like Moth see it, and then everyone can shoot.', until: clear },
      { say: 'Moth’s hits leave a trace that keeps hurting.', send: [['worm', IN, [60, 74, 88, 102, 116]]], most: 1 },
      {
        say: 'Drag Moth’s button onto a worm to send the Swarm.',
        ask: { order: 'ability', agent: 'moth', at: [180, 118], good: (s) => s.enemies.some((e) => e.swarm), again: 'Drop it closer to a worm.' },
      },
      { say: 'The Swarm eats one enemy, then jumps to the next.', until: clear, most: 12 },
    ],
  },
  rime: {
    battle: field(['rime', 'tine']),
    placed: [['tine', 'm']],
    steps: [
      { say: 'This is Rime. It fights with cold. Drag it to the pulsing socket.', ask: place('rime', 'right', [280, 215], 'Rime') },
      { say: 'Every hit makes an enemy slower, up to half its speed.', send: [['ransomware', IN, [90]]], until: clear },
      { say: 'A group is running for the Core.', send: [['worm', DOWN, [20, 32, 44, 56, 68]]], most: 0.5 },
      {
        say: 'Drag Rime’s button onto the group to Freeze it.',
        ask: { order: 'ability', agent: 'rime', at: [180, 196], good: (s) => s.enemies.filter((e) => e.frozen).length >= 4, again: 'Place it on the middle of the group.' },
      },
      { say: `Frozen for ${ABILITY.freezeSeconds} seconds. Time for Tine to shoot.`, until: clear, most: 12 },
    ],
  },
  foil: {
    battle: field(['foil', 'tine']),
    placed: [['tine', 'm']],
    steps: [
      { say: 'This is Foil, a decoy that steps in for others. Drag it to the pulsing socket.', ask: place('foil', 'right', [280, 215], 'Foil') },
      { say: 'Ransomware wants to lock Tine. Foil takes the hit instead.', send: [['ransomware', DOWN, [90]]], until: clear },
      { say: 'Now it gets busy, and Tine is alone.', send: [['worm', IN, [40, 58, 76, 94]]], most: 1 },
      {
        say: 'Drag Foil’s button onto Tine to Double it.',
        ask: { order: 'ability', agent: 'foil', at: [180, 285], good: (s) => s.agents.some((a) => a.id === 'tine' && a.doubled), again: 'Aim at Tine.' },
      },
      { say: 'For 8 seconds, Tine attacks as if there were two of it.', until: clear, most: 12 },
    ],
  },
  eddy: {
    battle: field(['eddy', 'tine']),
    placed: [['tine', 'right']],
    steps: [
      { say: 'This is Eddy, a decoy. Drag it to the pulsing socket.', ask: place('eddy', 'm', [180, 285], 'Eddy') },
      { say: 'Eddy sends whoever reaches its socket back, once each.', send: [['worm', DOWN, [90, 105, 120]]], until: clear },
      { say: 'These have got past already.', send: [['worm', HOME, [14, 30, 46]]], most: 0.5 },
      {
        say: 'Drag Eddy’s button onto them to Turn them around.',
        ask: { order: 'ability', agent: 'eddy', at: [180, 325], good: (s) => s.enemies.filter((e) => e.back).length >= 3, again: 'Place it on the middle of the group.' },
      },
      { say: 'They walk back for 3 seconds, right to where Tine can shoot.', until: clear, most: 12 },
    ],
  },
  splice: {
    battle: field(['splice', 'tine']),
    placed: [['tine', 'm']],
    steps: [
      { say: 'This is Splice, a crypto that repairs. Drag it to the pulsing socket.', ask: place('splice', 'left', [80, 215], 'Splice') },
      { say: 'A logic bomb hurts Tine. Splice repairs it, a little every second.', send: [['bomb', DOWN, [90]]], until: (s, seconds) => seconds > 5 && clear(s) },
      { say: 'Two at once are too much.', send: [['bomb', DOWN, [92, 98]]], until: (s) => s.agents.some((a) => a.offlineWhy === 'down') },
      {
        say: 'Tine is offline. Drag Splice’s button onto it to Restart it.',
        ask: { order: 'ability', agent: 'splice', at: [180, 285], good: (s) => s.agents.some((a) => a.id === 'tine' && a.boost), again: 'Aim at Tine.' },
      },
      { say: 'Back at once, and it hits harder for 5 seconds.', send: [['worm', IN, [70, 88, 106]]], until: clear },
    ],
  },
  plumb: {
    battle: field(['plumb']),
    placed: [],
    steps: [
      { say: 'This is Plumb, a hunter with patience. Drag it to the pulsing socket.', ask: place('plumb', 'right', [280, 215], 'Plumb') },
      { say: 'Plumb shoots rarely, but very hard, and reaches the whole field.', send: [['ransomware', IN, [5]]], until: clear },
      { say: 'Another one. The first shot takes most of it.', send: [['ransomware', IN, [60]]], until: (s) => s.enemies.some((e) => e.hp < 60), most: 6 },
      {
        say: 'Less than half is left. Drag Plumb’s button onto it for the Deadline.',
        ask: { order: 'ability', agent: 'plumb', at: [180, 130], good: (_, events) => events.some((e) => e.type === 'killed'), again: 'Drop it closer to the enemy.' },
      },
      { say: 'Gone at once. Against a stronger enemy it’s only a heavy hit.', until: (_, seconds) => seconds > 3 },
    ],
  },
  wick: {
    battle: field(['wick', 'tine']),
    placed: [['tine', 'm']],
    steps: [
      { say: 'Something is there, and Tine can’t see it. Bring Wick, a ghost.', send: [['rootkit', IN, [20]]], ask: place('wick', 'left', [80, 215], 'Wick') },
      { say: 'Wick finds hidden enemies from farther away than anyone else.', until: clear },
      { say: 'Here come two tough ones.', send: [['ransomware', IN, [80, 100]]], most: 0.5 },
      {
        say: 'Drag Wick’s button onto them to light the Lamp.',
        ask: { order: 'ability', agent: 'wick', at: [180, 125], good: (s) => within(s, s.lights?.[0], ABILITY.lampRadius) >= 2, again: 'Both have to be inside.' },
      },
      { say: `Every hit in the light does ${LAMP.bonus * 100}% more damage.`, until: clear, most: 12 },
    ],
  },
  bollard: {
    battle: field(['bollard', 'tine']),
    placed: [['tine', 'right']],
    steps: [
      { say: 'This is Bollard, a firewall. Put it in the enemies’ way.', ask: place('bollard', 'm', [180, 285], 'Bollard') },
      { say: 'Bollard holds one enemy, always the strongest. Even ransomware.', send: [['ransomware', DOWN, [90]]], until: clear },
      { say: 'It can’t hold a whole group.', send: [['worm', DOWN, [40, 56, 72, 88, 104]]], most: 0.5 },
      {
        say: 'Drag Bollard’s button onto Bollard itself to drop its Anchor.',
        ask: { order: 'ability', agent: 'bollard', at: [180, 285], good: (_, events) => events.some((e) => e.type === 'ability' && distance(e.x, e.y, 180, 285) <= ABILITY.anchorRadius), again: 'Let go near Bollard.' },
      },
      { say: 'Nothing near it moves for 3 seconds. Time to shoot.', until: clear, most: 12 },
    ],
  },
};

import type { AgentId, EnemyKind, Refusal } from '../sim/types';

/** All visible words. One place, so another language can be added later. */
export const AGENT_TEXT: Record<AgentId, { name: string; family: string; job: string; ability: string; aim: string; overclock: string; goodAgainst: EnemyKind[]; weak: string; worksWith: AgentId; together: string }> = {
  lintel: { name: 'Lintel', family: 'Firewall', job: 'Holds enemies at its socket.', ability: 'Seal', aim: 'Seal a cable for 4 seconds.', overclock: 'Holds one more enemy',
    goodAgainst: ['drone', 'worm'], weak: 'Holds only a few at a time, and takes the damage itself.', worksWith: 'tine', together: 'Tine shoots what Lintel holds.' },
  tine: { name: 'Tine', family: 'Hunter', job: 'Strong shots at one target.', ability: 'Lance', aim: 'Hit everything on the line.', overclock: 'Hits harder',
    goodAgainst: ['ransomware', 'collector', 'controller', 'trojan', 'bomb'], weak: 'Slow against a swarm, except with Lance.', worksWith: 'vesper', together: 'Vesper’s marks make Tine’s shots hit harder.' },
  murmur: { name: 'Murmur', family: 'Decoy', job: 'Draws enemies its way.', ability: 'Echo', aim: 'Place a false Core on a node.', overclock: 'Draws more enemies',
    goodAgainst: ['worm', 'bomb', 'drone'], weak: 'Does little damage alone.', worksWith: 'lintel', together: 'Murmur leads enemies to Lintel, who holds them.' },
  hasp: { name: 'Hasp', family: 'Crypto', job: 'Slows enemies, shields agents nearby.', ability: 'Unlock', aim: 'Free and shield one agent.', overclock: 'Slows more',
    goodAgainst: ['ransomware', 'spyware'], weak: 'Hardly does any damage.', worksWith: 'lintel', together: 'Hasp’s shields keep Lintel standing.' },
  vesper: { name: 'Vesper', family: 'Ghost', job: 'Reveals Trojans, marks targets.', ability: 'Sweep', aim: 'Reveal and mark all inside.', overclock: 'Reaches farther',
    goodAgainst: ['trojan', 'collector', 'spyware', 'controller'], weak: 'Its own shots are light.', worksWith: 'tine', together: 'Tine finishes what Vesper finds.' },
};
export const ENEMY_TEXT: Record<EnemyKind, { name: string; what: string; tip: string }> = {
  worm: { name: 'Worm', what: 'Copies itself if it lives for 8 seconds.', tip: 'Worms did the most damage. Put Tine near the entrance, and hit a group with Lance before they copy.' },
  drone: { name: 'Botnet', what: 'A weak swarm, run by one controller.', tip: 'The swarm got through. Hold it with Lintel, or destroy the controller first with Lance.' },
  controller: { name: 'Controller', what: 'Runs the swarm.', tip: 'A controller got through. Mark it with Vesper’s Sweep, then let Tine finish it.' },
  trojan: { name: 'Trojan', what: 'Looks like harmless traffic until revealed.', tip: 'Trojans slipped through. Use Vesper’s Sweep on the traffic, so your agents can see them.' },
  ransomware: { name: 'Ransomware', what: 'Locks the first agent it meets.', tip: 'Ransomware got through. Free the locked agent with Hasp’s Unlock, so it can fight again.' },
  spyware: { name: 'Spyware', what: 'Steals Bandwidth. Destroy it to get it all back.', tip: 'Spyware got away with your Bandwidth. Let Tine catch it early, or slow it with Hasp.' },
  bomb: { name: 'Logic bomb', what: 'Explodes when destroyed, or after 14 seconds. Hurts everyone near.', tip: 'Logic bombs got through. Destroy them early, while they are among other enemies.' },
  collector: { name: 'The Collector', what: 'Heals from everything destroyed near it.', tip: 'The Collector healed too much. Destroy the others far away from it, then turn everyone on it.' },
  traffic: { name: 'Traffic', what: 'Harmless. Let it pass.', tip: '' },
};
/** Who of these agents is good against an enemy, best first. */
export const handlers = (kind: EnemyKind, agents: readonly AgentId[]): AgentId[] =>
  agents.filter((a) => AGENT_TEXT[a].goodAgainst.includes(kind)).sort((a, b) => AGENT_TEXT[a].goodAgainst.indexOf(kind) - AGENT_TEXT[b].goodAgainst.indexOf(kind));
export const REFUSAL_TEXT: Record<Refusal, string> = {
  bandwidth: 'Not enough Bandwidth',
  occupied: 'That socket is taken',
  locked: 'Locked by ransomware',
  moving: 'Moved a moment ago',
  cooldown: 'Still recharging',
  offline: 'Offline for a moment',
  fixed: 'Keystone can’t be moved',
  invalid: 'Nothing to target there',
};
export const UI_TEXT = {
  wave: (n: number) => `Wave ${n}`,
  of: (n: number) => `of ${n}`,
  next: (names: string) => `Next: ${names}`,
  nextMany: 'Next: every kind',
  lastWave: 'Last wave',
  slowed: 'Time slowed',
  paused: 'Paused. You can still give orders. Hold a button below to see what an agent does.',
  bandwidth: 'Bandwidth',
  pause: 'Pause',
  resume: 'Resume',
  speed: 'Speed',
  deploy: (cost: number) => `Deploy ${cost}`,
  seconds: (n: number) => `${n} s`,
  down: (n: number) => `Down ${n} s`,
  moving: 'Moving',
  locked: 'Locked',
  aiming: 'Aiming',
  overclock: (cost: number) => `Overclock ${cost}`,
  maxed: 'Fully overclocked',
  pickSocket: (name: string) => `Tap a free socket for ${name}.`,
  won: 'Network held',
  lost: 'The Core went down',
  through: 'What got through',
  damage: (n: number) => (n === 1 ? '1 damage' : `${n} damage`),
  again: 'Play again',
  retry: 'Try again',
  done: 'done',
  notDone: 'not done',
  broken: 'Honeypot could not start. Close it and open it again.',
  hints: {
    deploy: 'Drag an agent from below to a socket.',
    more: 'Enemies follow the cables to your Core. Place another agent.',
    ability: 'Drag an agent’s button to aim its ability. Let go to use it.',
    overclock: 'Tap an agent, then overclock it.',
    reroute: 'Drag an agent on the field to move it to another socket.',
  },
};

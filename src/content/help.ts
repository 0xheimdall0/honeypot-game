import type { SystemId } from '../economy/news';
import type { EnemyKind } from '../sim/types';
import type { Systems } from '../economy/next';

/** What the enemies are outside of the game. Keep it true: check a source before changing a sentence. */
export const REAL: Record<Exclude<EnemyKind, 'controller'>, string> = {
  worm: 'A worm spreads by itself from one computer to the next, often through a flaw that was never updated. That’s why updates matter so much.',
  drone: 'A botnet is a crowd of infected devices, often cameras and routers, that obey one controller. Together they send spam or flood a website until it goes down.',
  trojan: 'A Trojan pretends to be something useful, so people open it themselves. Get programs only from places you trust.',
  ransomware: 'Ransomware encrypts files and asks for money to unlock them. A backup that isn’t connected to the computer is the best protection.',
  spyware: 'Spyware watches in secret and sends out what it finds, like passwords and messages. It tries hard to stay unnoticed.',
  bomb: 'A logic bomb is code hidden inside a normal program. It waits for a date or an event, and then does its damage.',
  rootkit: 'A rootkit hides deep in the system, so that normal tools don’t show it. Starting the computer from a clean disk and checking from there can find it.',
  collector: 'This one is made up. But real attackers do gather stolen data in one place before they send it out, and that’s a good moment to catch them.',
  spoofer: 'Spoofing means pretending to be someone else, for example with a faked sender address in an email. If a message asks for something urgent, check it another way first.',
  likeness: 'This one is made up. But attackers do study a defence and look for a way around its strongest part. That’s why several different layers protect better than a single one.',
  host: 'This one is made up. But every service that can be reached from outside is a door. Closing the ones nobody needs is one of the simplest protections there is.',
  traffic: 'Almost everything that moves in a network is normal. Much of a defender’s work is telling the two apart.',
};
export const HELP_TEXT = {
  title: 'Help',
  back: 'Battle',
  agents: 'Agents',
  enemies: 'Enemies met so far',
  noEnemies: 'Nobody yet. They appear here once you have fought them.',
  real: 'In real life:',
  how: 'How it works',
  practice: 'Practice again',
};
export interface Topic {
  title: string;
  text: string;
  /** Shown once this is in use. Without it, always. */
  from?: keyof Systems | SystemId;
}
export const TOPICS: readonly Topic[] = [
  { title: 'A battle', text: 'Enemies follow the cables to your Core. Drag an agent from below to a socket. Hold its button first to see what it’s good for. Agents cost Bandwidth, which comes in over time and for every enemy destroyed. The battle is lost when the Core has nothing left.' },
  { title: 'Abilities', text: 'Once an agent is on the field, drag its button to aim its ability. Time slows down while you aim. Let go to use it, or drag back down to cancel.' },
  { title: 'Overclock and move', text: 'Tap an agent on the field to overclock it for this battle. Drag it to a free socket to move it. It’s offline for a moment after a move.' },
  { title: 'The map', text: 'Scan from a place you have cleared to see what lies around it. Some places stay hidden. An odd echo is worth a tap, and some places are worth a second scan.' },
  { title: 'Your squad', text: 'You choose who goes before every battle. The list of enemies shows who is good against them. More places in the squad come with the story.' },
  { title: 'Stars', text: 'Every battle has three: win it, keep the Core untouched, and one special task. You can come back for them at any time.' },
  { title: 'Levels', text: 'Cycles raise an agent’s damage and integrity. Every win brings some, also in places you already know.', from: 'levels' },
  { title: 'Ranks and core chips', text: 'Fragments of an agent’s family raise its rank, and new ranks add new effects. From level 15 on, you choose one of two core chips. You can change it later.', from: 'ranks' },
  { title: 'Modules', text: 'Every win brings a module. Each agent has three slots, and three of the same set add a special effect. Scrap makes them stronger. Recycle the ones you don’t need.', from: 'modules' },
  { title: 'Replay', text: 'A battle you won with 3 stars can be replayed for its full loot, without playing it. Every battle you win gives 2 Replays, and you can keep 30.', from: 'replay' },
  { title: 'Tracking', text: 'Pin a rank on an agent’s page, or a set on a module’s page. The map then marks the best place to get what is missing.', from: 'track' },
  { title: 'Threat levels', text: 'Places you’ve won have a level 2, and later a level 3. Enemies are tougher, and the loot is better. Nothing in the story needs them.', from: 'threat' },
  { title: 'While you’re away', text: 'Your agents collect Cycles and Scrap while the game is closed, for up to 24 hours. There’s nothing to miss: battles always give more.', from: 'away' },
  { title: 'Intercept', text: 'Signals come from battles you win, new stars and records. Each draw shows its real odds, and a new side of an agent is certain after a few. A side changes the ability, never the strength. You choose it under About, on the agent’s page.', from: 'intercept' },
  { title: 'Endless', text: 'Waves that never stop, each a little harder. Every 5 waves you get loot and choose one of three changes for this run. You can stop after any wave and go on later.', from: 'endless' },
];

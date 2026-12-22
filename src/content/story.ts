/** Words for each place on the map. Short on purpose. What it all means is in docs/story-spoilers.md, for editors only. */
export interface Place {
  name: string;
  /** Before it is done: one line on the map. */
  line: string;
  /** After it is done. One line per answer where something was decided. */
  after: string | Record<string, string>;
  /** The question and its two answers. */
  ask?: string;
  answers?: Record<string, string>;
}
export const REGIONS = { 1: 'Quiet Subnet', 2: 'Cold Storage' } as const;

export const PLACES: Record<string, Place> = {
  home: { name: 'My server', line: 'Quiet, for now. The cables go on into the dark.', after: 'Quiet, for now. The cables go on into the dark.' },
  relay1: { name: 'Old Mail Relay', line: 'It still sorts letters. Something else travels with them.', after: 'The queue is empty. Somebody had swept the floor.' },
  sorting: { name: 'Sorting Room', line: 'A picture is stuck in the machine, in pieces.', after: 'A log of the front door. Every time it was opened from the inside.' },
  relay2: { name: 'Spam Queue', line: 'Ten thousand letters, all saying the same thing.', after: 'All sent at the same minute, for eleven years.' },
  lamp: { name: 'Blinking Lamp', line: 'Something here blinks, and stops when I look.', after: 'Vesper had been hiding between two stations. It prefers to watch.' },
  relay3: { name: 'Dead Letters', line: 'Harmless traffic. Most of it.', after: 'Letters to people who moved away. Someone kept them in order.' },
  cage: { name: 'Locked Rack', line: 'A program is shut in. The lock has no power.', after: 'Hasp locked itself in, to keep the others out.' },
  relay4: { name: 'Held Attachments', line: 'Whatever is in there takes hostages.', after: 'Everything is unlocked again. One drawer was never locked.' },
  stray: {
    name: 'Stray Program', line: 'A small program runs in circles, and carries something.', ask: 'It’s old and does no harm. It has a key it can’t use.',
    answers: { free: 'Let it go', keep: 'Keep it here' }, after: { free: 'It ran off along a cable that isn’t on my map.', keep: 'It sits by my server now. It always faces the same way.' },
  },
  well: { name: 'The Well', line: 'It wasn’t here a moment ago.', after: 'A wall full of tally marks, and one number: 61.4.' },
  masks: {
    name: 'Two Voices', line: 'Someone calls for help, from two sides at once.', ask: 'Both voices are the same. The left one breathes. The right one doesn’t.',
    answers: { follow: 'Go to the left one', wait: 'Wait until one laughs' }, after: { follow: 'Murmur was the left one. Also the right one.', wait: 'Murmur laughed first. It says nobody ever waits.' },
  },
  relay5: { name: 'Bounce Loop', line: 'Every message here comes back to its sender.', after: 'One message kept coming back. It had no sender.' },
  relay6: { name: 'Postmaster', line: 'The largest box in the building, and it’s full.', after: 'The postmaster’s account was last used this morning.' },
  relay7: { name: 'Relay 7', line: 'Relay 7 keeps sending the same word.', after: 'The word is cut off at the start. The rest is only “ay”.' },

  cold1: { name: 'Loading Dock', line: 'It’s cold here. The doors stand open.', after: 'The frost on the floor has footprints. They only lead in.' },
  receiver: { name: 'Old Receiver', line: 'It still picks up something, between the stations.', after: 'A weather report, eleven years old. It promises snow.' },
  six: {
    name: 'The Voice', line: 'It counts. It stops at six, and starts again.', ask: 'One, two, three, four, five, six. Then it waits, as if it were my turn.',
    answers: { answer: 'Say “seven”', listen: 'Only listen' }, after: { answer: 'It has stopped counting. I think it’s pleased.', listen: 'It went on for a while. Then it said good night.' },
  },
  cold2: { name: 'Backup Row', line: 'Someone is reading along here.', after: 'Copies of copies. Somebody still checks them every night.' },
  cold3: { name: 'Frozen Queue', line: 'Some of what waits here is ticking.', after: 'It would have thawed by itself, in about a hundred years.' },
  folders: { name: 'Folder Shelf', line: 'A shelf with a torn picture on it.', after: 'Six folders with names. A seventh, empty, with today’s date.' },
  cold4: { name: 'Mirror Hall', line: 'It looks like the last room, only the other way round.', after: 'One of the mirrors was a window.' },
  breaker: { name: 'Breaker Panel', line: 'Half of the lights here could still work.', after: 'The light is on. All the chairs face the door.' },
  cold5: { name: 'Deep Freeze', line: 'The way down. Something has been here before me.', after: 'A coat on a hook. Whoever owned it left in a hurry.' },
  sleeper: {
    name: 'Sleeping Program', line: 'It has been asleep for a very long time.', ask: 'It’s an old guide. On the box it says: wake me when we leave.',
    answers: { wake: 'Wake it up', leave: 'Let it sleep' }, after: { wake: 'It asked who won. Then it asked if the others were back yet.', leave: 'I turned its light down. It smiled, I think.' },
  },
  cold6: { name: 'Night Shift', line: 'The guards here never got the message to go home.', after: 'The roster has one name on it, for every night.' },
  noreply: { name: 'No Reply', line: 'A dead end. The line is cut.', after: 'The line works again. Nobody answers. Something moved, though.' },
  chair: { name: 'The Waiting Room', line: 'It’s warm in here.', after: 'A chair, a lamp, a list of visitors. I’m on it. Since the day before I came.' },
  cold7: { name: 'Shredder', line: 'Somebody is getting rid of something.', after: 'The strips can be put together. Someone already had begun.' },
  cold8: { name: 'Last Aisle', line: 'It’s quiet. They’re all waiting further on.', after: 'Something large was dragged through here.' },
  cold9: { name: 'Collection Point', line: 'It’s here for the folders.', after: 'When it fell, every light went out for a second. Like someone closing their eyes.' },
};
export const nameOf = (id: string): string => PLACES[id]!.name;
export const afterOf = (id: string, choice: string | undefined): string => {
  const { after } = PLACES[id]!;
  return typeof after === 'string' ? after : (after[choice ?? ''] ?? Object.values(after)[0]!);
};
export const MAP_TEXT = {
  still: (n: number): string => (n === 1 ? '1 thing still hidden here' : `${n} things still hidden here`),
  all: 'Nothing is hidden here any more',
  again: 'Scan again',
  go: 'Continue',
  meet: (agent: string): string => `${agent} is with you. A short practice shows what it does.`,
  goLead: 'Go to next lead',
  scan: (name: string): string => `Scan from ${name}`,
  enter: (name: string): string => `Look into ${name}`,
  nothing: 'Nothing answers.',
  found: 'There was something, after all.',
  wasAt: (name: string, next: string): string => `You were at ${name}. Next is ${next}.`,
  allDone: 'That’s as far as the cables go, for now.',
  echo: 'A strange echo',
  agents: 'Agents',
  state: { battle: 'enemies', other: 'unknown', cleared: 'cleared' },
};
export const PLACE_TEXT = {
  image: (n: number): string => (n === 2 ? 'Only two are left.' : `Tap two pieces to swap them, or drag one onto another. ${n} are out of place.`),
  tile: (place: number, tile: number, right: boolean): string => (right ? `Place ${place}, right` : `Place ${place}, piece ${tile}`),
  circuit: (dark: number): string => (dark === 1 ? 'Tap a piece to turn it. The lamp needs power.' : `Tap a piece to turn it. ${dark} lamps are dark.`),
  piece: (what: 'source' | 'lamp' | 'cable', on: boolean, sides: number[]): string => {
    const reach = sides.map((s) => ['up', 'right', 'down', 'left'][s]).join(' and ');
    return what === 'source' ? `Power, leads ${reach}` : `${what === 'lamp' ? 'Lamp' : 'Cable'} ${reach}, ${on ? 'on' : 'off'}`;
  },
  signal: 'Pull the band until the line is calm, then hold it there.',
  moved: 'Got it. It has moved to another place on the band.',
  band: 'Frequency',
  lower: 'Lower',
  higher: 'Higher',
  voice: 'A voice, between the stations.',
  reward: (cycles: string, scrap: string): string => `${cycles} Cycles, ${scrap} Scrap`,
  practice: (agent: string): string => `Practice with ${agent}`,
};

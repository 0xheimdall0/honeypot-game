/** Words for each place on the map. Short on purpose. What it all means is in docs/story-spoilers.md, for editors only. */
export interface Place {
  name: string;
  /** Before it is done: one line on the map. */
  line: string;
  /** Another first line, when something was decided elsewhere. */
  recalls?: { place: string; lines: Record<string, string> };
  /** After it is done. One line per answer where something was decided. */
  after: string | Record<string, string>;
  /** The question and its two answers. */
  ask?: string;
  answers?: Record<string, string>;
}
export const REGIONS = { 1: 'Quiet Subnet', 2: 'Cold Storage', 3: 'The Glasshouse', 4: 'Undertow', 5: 'The Keeper’s Room' } as const;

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

  glass1: { name: 'Front Room', line: 'It looks exactly like my server.', after: 'The same desk, the same cables. Only the door is on the wrong side.' },
  station: { name: 'Weather Station', line: 'It has been trying to say something for a while.', after: 'The snow it promised is here. It’s called Sleet, and asks if it’s late.' },
  glass2: { name: 'Second Front Room', line: 'The same room again. One of the cables trembles.', after: 'This time the door is right. The window is painted on.' },
  glass3: { name: 'Potting Shed', line: 'Things are grown here, from cuttings.', after: 'Rows of small servers, none of them finished. Each is a little more like mine.' },
  boiler: { name: 'Boiler Room', line: 'The heating is off. The pipes are still warm.', after: 'Cinder went straight to the valve. It has never been here before.' },
  glass4: { name: 'Long Table', line: 'The table is laid. I must be early.', after: 'One chair, one cup. By the dust, they’re put out every evening.' },
  pane: { name: 'Broken Pane', line: 'A window lies on the floor, in pieces.', after: 'Moth sat down on the lamp in it. It says the lamp used to be on the left.' },
  glass5: { name: 'Relay 7, Again', line: 'It repeats a word too. With pauses, as if it were practising.', after: 'The same word. Here it comes out as “tay”.' },
  glass6: { name: 'Rehearsal Room', line: 'Steps on gravel. Always the same eleven.', after: 'They’re on a tape. They come in, they stop, and they never leave.' },
  cutting: {
    name: 'The First Copy', line: 'It isn’t locked. It never was.',
    recalls: { place: 'stray', lines: { free: 'The small program sits at the door, with its key. It has been waiting for me.', keep: 'The small program’s key fits. So this is what it was always facing.' } },
    after: 'The oldest of them all. Someone else’s desk, someone else’s cup, and a six on the door.',
  },
  frost: {
    name: 'Frosted Door', line: 'There is writing on the glass, from the other side.', ask: '“Not ready.” It’s written backwards, so that I can read it.',
    answers: { knock: 'Knock', wait: 'Wait until it’s ready' }, after: { knock: 'Something was quickly put away. Then Rime opened, as if nothing had happened.', wait: 'After a while the words were wiped off. Rime opened, and thanked me for waiting.' },
  },
  glass7: { name: 'Winter Garden', line: 'Flowers of ice. All of them face me.', after: 'They turned while I walked past. Someone must have taught them.' },
  glass8: { name: 'The Best Copy', line: 'This one could really be mine.', after: 'Everything was right, down to the scratch on the desk. I made that scratch yesterday.' },

  drain1: { name: 'Low Door', line: 'The floor slopes here. Everything rolls the same way.', after: 'There’s an arrow painted on the floor. It’s old, and it points to my server.' },
  coats: { name: 'Cloakroom', line: 'A picture of a cloakroom, in pieces. One of the coats moved.', after: 'Six coats, six names. Foil was wearing all of them. The seventh hook is at my height.' },
  drain2: { name: 'Long Slope', line: 'Nobody had to break in here.', after: 'The lock is fine. The password lies beside it, written very neatly.' },
  drain3: { name: 'Welcome Desk', line: 'The sign says: come in. It doesn’t say to whom.', after: 'A stack of invitations, all sent. None of them to people.' },
  pump: { name: 'Pump Room', line: 'Three pumps, and all of them run the wrong way.', after: 'They pull towards my server. Eddy has been swimming against it for a long time.' },
  notebook: { name: 'Her Notebook', line: 'The same number, and it still answers.', after: '“I can’t stay. So I’ve left it one rule, and then somebody will.” The next page is torn out.' },
  drain4: { name: 'The Bend', line: 'Six ways lead out of here. It says so on the wall.', after: 'I followed all six. Each one came out at my own door.' },
  junction: { name: 'Junction Box', line: 'Only one cable ever led out. It’s been cut.', after: 'Splice was holding the two ends together. It was cut from this side.' },
  drain5: { name: 'Old Office', line: 'There’s a name on the door, almost worn off.', after: 'Ines Varga, administrator. Her calendar stops eleven years ago.' },
  drain6: { name: 'Handover', line: 'A checklist hangs here. One box is still empty.', after: '“Power: paid. Lamps: on. Someone to look after it:” That’s the empty one.' },
  landing: {
    name: 'The Landing', line: 'Stairs, going down. Somebody left a lamp on the last step.',
    recalls: { place: 'sleeper', lines: { wake: 'The old guide is here already. It knew the way all along. Nobody had asked.', leave: 'There’s a lamp on the last step. It’s turned down low, the way I did it for the sleeper.' } },
    ask: 'Bollard holds a rope that runs down into the dark. It asks if I’ll come back up.',
    answers: { promise: 'Say that I will', unsure: 'Say that I don’t know' }, after: { promise: 'Bollard tied the rope twice. Further down, a light went out.', unsure: 'Bollard nodded, and tied the rope twice anyway. Further down, a light went on.' },
  },
  drain7: { name: 'Last Step', line: 'It’s warm down here, and somebody is humming.', after: 'It stopped when I came in. It was the tune my server makes at night.' },
  drain8: { name: 'Familiar Ground', line: 'Somebody is standing where I would stand.', after: 'It fought just as I do. Only it never once looked at the door.' },

  keep1: { name: 'Name Tag', line: 'It’s dark here, except for one light at the far end.', after: 'By the door hangs a tag with my name. It was put there the day before I came.' },
  plans: { name: 'Building Plan', line: 'A large drawing, in pieces. Something heavy hangs in front of it.', after: 'My server, eleven years ago. Every weak spot was drawn in on purpose.' },
  keep2: { name: 'Key Cabinet', line: 'Hundreds of hooks, and a label under each one.', after: 'One key for every attack I ever stopped. Each was handed out from in here.' },
  keep3: { name: 'Six Drawers', line: 'Six drawers with numbers. The seventh has no dust on it.', after: 'Notes on how each of the six worked. The first one aimed just like Tine.' },
  lantern: { name: 'Night Watch', line: 'Someone calls out on every channel, and somebody else holds the light.', after: 'Always the same word, to everyone. It never learned how to ask. Wick has kept it company.' },
  keep4: { name: 'Torn Page', line: 'A single page, framed, right under the lamp.', after: '“Keep someone here, so it is not lost.” That’s the rule. It never had another one.' },
  sign: { name: 'Open Sign', line: 'A sign for the front window. It has lost its power.', after: 'It says “open”, and its cable ends at my server. So that’s what my server was for.' },
  keep5: { name: 'Unsent Letters', line: 'A drawer full of letters. The first line is always crossed out.', after: '“I’m sorry about the attacks. I didn’t know what else would bring somebody.”' },
  keep6: { name: 'Its Diary', line: 'One line for every evening, for eleven years.', after: 'Mostly one word: “Nobody.” Then, on the day I came: “Somebody.”' },
  seventh: { name: 'The Seventh Folder', line: 'The one that was empty.', after: 'There’s a page in it now. It says: “This one came back.”' },
  keep7: { name: 'Last Door', line: 'The light is right behind this door.', after: 'Something small moved behind it. Then every lock in the house turned at once.' },
  keep8: { name: 'Every Door', line: 'It thinks I’ve come to say goodbye. So now all of them are open.', after: 'The last one fell shut. It was so quiet that I could hear the lamp.' },
  light: {
    name: 'Its Room', line: 'One chair, one lamp, and somebody who keeps very still.',
    recalls: { place: 'landing', lines: { promise: 'One chair, one lamp. On the wall it says: “Will come back up. Promised.”', unsure: 'One chair, one lamp. On the wall it says: “Doesn’t know yet.” There’s a lot of room below.' } },
    ask: 'It has only ever had one rule. There’s a pen here, and I could write it another.',
    answers: { close: 'Close the doors', leave: 'Leave a light on' }, after: { close: '“You can close them now.” It read that twice, and went to look for its keys.', leave: '“Ask, instead of pulling.” It read that twice, and moved the lamp to the window.' },
  },
};
/** The last page. `word` stands alone at the end. */
export const ENDING: Record<string, { lines: string[]; word: string }> = {
  close: { word: 'Stay?', lines: [
    'We closed the doors together, one after another. Nobody is let in any more.',
    'The house is safe now, and it’s still swept every evening. When it misses me, it thinks of an old attack, and I come over and win.',
    'This morning there was a message on my screen. For the first time it wasn’t cut off, and for the first time it was a question.',
  ] },
  leave: { word: 'Stay?', lines: [
    'The doors are closed. In the window there’s a lamp, and whoever sees it can decide.',
    'Then it sent one message out into the network, properly, to everyone at once. It took all evening to write.',
    'I got it too. For the first time it wasn’t cut off, and for the first time it was a question.',
  ] },
};
/** Where the last page belongs. */
export const LAST = 'light';
/** What is said about a place before it is done. */
export const lineOf = (id: string, choices: Readonly<Record<string, string>>): string => {
  const { line, recalls } = PLACES[id]!;
  return recalls?.lines[choices[recalls.place] ?? ''] ?? line;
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
  left: (stars: number, hidden: number): string => {
    const open = [stars && (stars === 1 ? '1 star' : `${stars} stars`), hidden && (hidden === 1 ? '1 hidden place' : `${hidden} hidden places`)].filter(Boolean).join(' and ');
    return open ? `That’s the whole story. ${open} still to find.` : 'That’s the whole story, down to the last star.';
  },
  lastPage: 'Read the last page',
  close: 'Back to the map',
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

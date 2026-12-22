import { FAMILY, MINE } from './shapes';

const line = (d: string, width = 3, opacity = 1): string => `<path d="${d}" fill="none" stroke="${MINE}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round" opacity="${opacity}"/>`;
const solid = (d: string, opacity = 1): string => `<path d="${d}" fill="${MINE}" opacity="${opacity}"/>`;
/** Scan rings around a point. They run through every tile, so each one shows where it belongs. */
const rings = (x: number, y: number): string => Array.from({ length: 19 }, (_, i) => `<circle cx="${x}" cy="${y}" r="${18 + i * 24}" fill="none" stroke="${MINE}" stroke-width="1.5" opacity="${0.42 - i * 0.012}"/>`).join('');
/** Four strokes and one across, for each group of five. */
const tally = (x: number, y: number, n: number, tilt = 0): string => {
  const strokes = Array.from({ length: Math.min(n, 4) }, (_, i) => `M${x + i * 9 + tilt} ${y}l${-tilt} 30`).join('');
  return line(strokes + (n > 4 ? `M${x - 6} ${y + 24}l40 -18` : ''), 2.5, 0.9);
};
const warm = FAMILY.lintel;

/** Four scans, 300 by 400. What they mean is not for this file. */
export const PICTURES: Record<string, string> = {
  // A front door, seen from inside. Letters on the floor, a list beside it.
  sorting: rings(196, 226)
    + line('M22 372H278M22 372L0 400M278 372L300 400M150 372L144 400', 2, 0.6)
    + line('M84 372V84H224V372', 5) + line('M96 372V96H212V372', 2)
    + solid('M212 96L236 88V384L212 372Z', 0.3) + line('M212 96L236 88V384L212 372', 3)
    + line('M112 116H196V206H112ZM112 226H196V350H112Z', 2, 0.7)
    + solid('M190 214h14v7h-14z') + line('M200 221v14', 4) + `<circle cx="200" cy="240" r="6" fill="${MINE}"/>`
    + line('M20 60H66V196H20Z', 3) + line('M28 76H58M28 90H52M28 104H58M28 118H46M28 132H58M28 146H54M28 160H58M28 174H40', 2.5, 0.8)
    + line('M110 24A40 40 0 0 1 198 24', 3) + line('M154 24V46M140 46H168', 3) + solid('M140 50h28l8 14h-44z', 0.5)
    + line('M34 326L76 318L80 344L38 352ZM34 326L60 334L76 318', 2.5) + line('M252 330L290 338L284 362L246 354ZM252 330L266 348L290 338', 2.5)
    + line('M258 130V190M258 130L276 122V200L258 190', 2.5, 0.8),
  // A curved wall, days counted on it, and a number.
  well: rings(150, 70)
    + line('M20 0V400M280 0V400', 4) + line('M20 96Q150 136 280 96M20 214Q150 254 280 214M20 322Q150 362 280 322', 1.5, 0.5)
    + line('M84 6V112M148 30V124M212 8V112M52 116V230M116 126V238M180 128V238M244 120V228M84 232V340M148 240V346M212 232V340M52 336V400M116 348V400M180 350V400M244 338V400', 1.5, 0.35)
    + tally(34, 30, 5) + tally(98, 48, 5, 3) + tally(162, 44, 5) + tally(226, 30, 5, -3)
    + tally(66, 140, 5, 2) + tally(192, 144, 5) + tally(30, 180, 3) + tally(246, 178, 4)
    + line('M78 262Q58 276 60 300Q62 318 76 316Q92 312 88 296Q80 286 62 298', 5) + line('M112 270L124 260V318', 5)
    + `<circle cx="148" cy="314" r="4.5" fill="${MINE}"/>` + line('M192 318V260L166 300H204', 5)
    + line('M48 252Q30 296 56 330M222 254Q244 296 214 332', 2, 0.6)
    + tally(34, 356, 5, -2) + tally(130, 362, 5) + tally(214, 356, 2, 2),
  // A shelf. Six folders with a name, the last one without.
  folders: rings(236, 214)
    + line('M8 118H292M8 300H292', 5) + line('M8 128H292M8 310H292', 2) + line('M16 0V400M284 0V400', 3, 0.7)
    + line('M34 128V146M266 128V146M34 310V336M266 310V336', 3, 0.6)
    + [0, 1, 2, 3, 4, 5].map((i) => {
      const x = 26 + i * 32;
      const top = 166 + [0, 8, 3, 12, 5, 9][i]!;
      return line(`M${x} 300V${top}h26V300`, 3) + solid(`M${x + 6} ${top + 14}h14v44h-14z`, 0.85) + line(`M${x + 8} 284h${[10, 6, 10, 8, 4, 10][i]}`, 3, 0.8) + line(`M${x + 13} ${top + 70}v${[20, 28, 14, 24, 10, 26][i]}`, 2, 0.5);
    }).join('')
    + `<path d="M228 300V168h30V300M234 184h18v42h-18z" fill="none" stroke="${MINE}" stroke-width="3" stroke-dasharray="7 6"/>`
    + line('M40 118V70H98V118M48 82H90M48 94H78', 3) + line('M116 118V52H138V118M142 118V62H160V118', 3) + line('M196 118L210 60L232 66L218 118', 3)
    + line('M250 20V60M238 32L250 20L262 32', 2, 0.5) + line('M30 24H120M30 36H92', 2, 0.6)
    + line('M52 400V350H128V400M60 362H120', 3) + line('M164 400L172 344H236L244 400', 3) + line('M186 344Q204 324 222 344', 3),
  // A chair, a lamp that is on, and a list.
  chair: rings(212, 118)
    + `<path d="M176 128L108 372H296V300L248 128Z" fill="${warm}" opacity="0.16"/>`
    + line('M0 372H300', 3) + line('M20 372L4 400M96 372L88 400M178 372V400M260 372L272 400', 2, 0.5)
    + line('M212 0V72', 3) + `<path d="M186 72H238L256 124H168Z" fill="${warm}" opacity="0.9"/>` + `<circle cx="212" cy="134" r="8" fill="${warm}"/>`
    + line('M130 372V188Q130 178 140 178H190Q200 178 200 188V286', 4) + line('M130 286H226V372M200 286V372M130 306H226', 4) + line('M142 194H188V268H142ZM142 218H188M142 244H188', 2, 0.7)
    + line('M22 92H92V238H22Z', 3) + line('M32 110H80M32 126H72M32 142H82M32 158H66M32 174H80M32 190H74', 2.5, 0.8) + `<path d="M32 214H82" stroke="${warm}" stroke-width="4" stroke-linecap="round"/>`
    + line('M42 92L57 66L72 92', 2) + line('M24 372V300H92V372M24 322H92M52 311H64', 3) + line('M40 300V282H60V300M60 286Q70 286 66 296H60', 2.5)
    + line('M264 372V236M250 236H278M264 258L250 246M264 270L280 256', 3),
};

const violet = FAMILY.murmur;
/** One drawing for each decision, 300 by 260. */
export const FIGURES: Record<string, string> = {
  // It runs in circles, with a key.
  stray: rings(150, 130) + `<path d="M150 50A80 80 0 1 1 72 112" fill="none" stroke="${MINE}" stroke-width="3" stroke-dasharray="3 11" stroke-linecap="round"/>`
    + solid('M62 88h26v26h-26z') + `<circle cx="70" cy="98" r="2.5" fill="#03070b"/><circle cx="80" cy="98" r="2.5" fill="#03070b"/>` + line('M66 114v10M84 114v10', 4)
    + `<circle cx="112" cy="84" r="9" fill="none" stroke="${warm}" stroke-width="4"/><path d="M121 84H152M142 84v9M150 84v7" fill="none" stroke="${warm}" stroke-width="4" stroke-linecap="round"/>` + line('M88 98L103 89', 2.5),
  // The same face twice.
  masks: rings(150, 130) + [[86, 1], [214, 0]].map(([x, breath]) => line(`M${x! - 42} 74Q${x} 54 ${x! + 42} 74V130Q${x! + 38} 176 ${x} 192Q${x! - 38} 176 ${x! - 42} 130Z`, 4)
    + `<path d="M${x! - 26} 108q10 -9 20 0M${x! + 6} 108q10 -9 20 0M${x! - 16} 148q16 12 32 0" fill="none" stroke="${violet}" stroke-width="4" stroke-linecap="round"/>`
    + (breath ? line(`M${x! - 14} 210q7 -8 14 0t14 0M${x! - 8} 224q6 -6 12 0t10 0`, 2.5, 0.7) : '')).join(''),
  // Six counts, and a gap.
  six: rings(150, 130) + [0, 1, 2, 3, 4, 5].map((i) => line(`M${36 + i * 33} ${130 - [26, 40, 32, 46, 30, 38][i]!}V${130 + [26, 40, 32, 46, 30, 38][i]!}`, 7)).join('')
    + `<path d="M246 104V156" stroke="${MINE}" stroke-width="3" stroke-dasharray="6 7" stroke-linecap="round"/>` + line('M20 226H280', 2, 0.5) + [0, 1, 2, 3, 4, 5].map((i) => line(`M${36 + i * 33} 220v12`, 2, 0.8)).join(''),
  // Asleep in its box.
  sleeper: rings(150, 150) + line('M66 126H234V222H66ZM66 126L46 98M234 126L254 98M46 98H112M254 98H188', 4) + solid('M112 98h76v62h-76z', 0.95)
    + `<path d="M124 124q8 7 16 0M160 124q8 7 16 0" fill="none" stroke="#03070b" stroke-width="4" stroke-linecap="round"/>` + line('M150 98V78', 3) + `<circle cx="150" cy="72" r="6" fill="${warm}"/>`
    + line('M84 180H216M84 196H180', 3, 0.7) + line('M200 72h14l-14 16h14M226 44h18l-18 20h18', 3, 0.8),
};

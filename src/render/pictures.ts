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
  // A window in a glasshouse. Behind it a room, a lamp that is on, and somebody small on it.
  pane: rings(206, 176)
    + line('M30 400V150Q30 28 150 28Q270 28 270 150V400', 5) + line('M42 400V152Q42 40 150 40Q258 40 258 152V400', 2, 0.6)
    + line('M150 40V400M42 160H258M42 276H258', 3, 0.8)
    + `<path d="M176 204L142 372H254V320L236 204Z" fill="${warm}" opacity="0.15"/><path d="M182 158H230L242 204H170Z" fill="${warm}" opacity="0.9"/>` + line('M206 48V158', 2.5)
    + `<path d="M206 150C196 132 180 134 178 146C180 156 194 158 206 152C218 158 232 156 234 146C232 134 216 132 206 150Z" fill="${FAMILY.vesper}"/><path d="M204 138L198 126M208 138L214 126" stroke="${FAMILY.vesper}" stroke-width="2.5" stroke-linecap="round"/>`
    + line('M56 372H250M70 372V316H136V372M80 316V286H126V316', 3) + line('M88 296H118M88 304H108', 2, 0.6) + line('M70 334H136M96 326H110', 2, 0.6)
    + line('M54 74L92 120L78 158M92 120L150 98M92 120L118 176L84 226M118 176L150 190', 2, 0.85) + line('M258 238L226 262L236 300M226 262L186 252M226 262L206 320L236 352', 2, 0.6)
    + line('M10 30L22 52M8 90H22M10 150L22 142M8 220H20M10 290L22 300M8 360H20M290 30L278 52M292 90H278M290 150L278 142M292 220H280M290 290L278 300M292 360H280', 2, 0.5)
    + line('M52 250q14 -18 6 -40M60 262q18 -4 22 -22M168 398q6 -20 -4 -32M176 398q16 -8 14 -24', 2.5, 0.7),
  // A desk that belongs to someone else, a cup, and a door with a count on it.
  cutting: rings(92, 206)
    + line('M0 344H300M0 344L0 400M54 344L36 400M118 344L110 400M182 344L190 400M246 344L266 400', 2, 0.5)
    + line('M190 344V64H284V344', 5) + line('M202 344V76H272V344', 2, 0.7) + line('M212 216h12', 5) + tally(218, 118, 5) + tally(258, 118, 1)
    + line('M14 246H172M14 256H172M26 256V344M160 256V344M108 256V344M108 298H160M130 276h8M130 320h8', 4)
    + `<circle cx="92" cy="180" r="52" fill="#03070b" stroke="${MINE}" stroke-width="4"/><circle cx="92" cy="180" r="38" fill="none" stroke="${MINE}" stroke-width="2" opacity="0.7"/><circle cx="92" cy="180" r="13" fill="${MINE}"/>` + line('M70 246L78 230M114 246L106 230', 4)
    + line('M142 246V218H164V246M164 224Q176 224 174 233Q172 241 164 240', 3) + line('M148 210q-5 -7 0 -13t0 -13M158 210q-5 -7 0 -13t0 -13', 2, 0.6)
    + line('M40 344V300H88V344M46 300V270H82V300', 3, 0.8)
    + line('M16 28H128V98H16ZM72 28V98M16 63H128', 3) + line('M26 92q8 -20 20 -8t16 -10M84 54q10 -14 18 -4t16 -8', 2, 0.6)
    + line('M150 40H176M150 52H170M150 64H176M150 76H166', 2.5, 0.6),
  // Seven hooks. Six coats with a name, and someone inside one of them.
  coats: rings(224, 250)
    + line('M8 62H292M8 72H292', 4) + line('M0 372H300M34 372L20 400M110 372L104 400M190 372L196 400M266 372L280 400', 2, 0.5)
    + [[26, 128], [64, 196], [102, 150], [140, 214], [178, 138], [216, 176]].map(([x, long], i) => {
      const [y, end, wide] = [92 + (i % 2) * 5, 118 + long!, 21 + (i % 3)];
      return line(`M${x} 72V${y}`, 3)
        + `<path d="M${x! - 7} ${y}L${x! - 19} ${y + 12}L${x! - 25} ${y + 74 + (i % 2) * 10}L${x! - 16} ${y + 77 + (i % 2) * 10}L${x! - 13} ${y + 46}L${x! - wide} ${end}H${x! + wide}L${x! + 13} ${y + 46}L${x! + 16} ${y + 77 + (i % 3) * 6}L${x! + 25} ${y + 74 + (i % 3) * 6}L${x! + 19} ${y + 12}L${x! + 7} ${y}L${x} ${y + 16}Z" fill="#03070b" stroke="${MINE}" stroke-width="2.8" stroke-linejoin="round"/>`
        + line(`M${x} ${y + 16}V${end}`, 2, 0.6) + solid(`M${x! - 11} 42h22v12h-22z`, 0.85) + [0, 1, 2].slice(0, 1 + (i % 3)).map((k) => solid(`M${x! + 4} ${y + 34 + k * 20}h5v5h-5z`, 0.8)).join('') + line(`M${x! - 13} ${y + 92 + i * 3}h8`, 2.5, 0.7);
    }).join('')
    + `<path d="M252 72V100Q252 112 262 108" fill="none" stroke="${MINE}" stroke-width="4" stroke-dasharray="6 6"/><path d="M241 42h22v12h-22z" fill="none" stroke="${MINE}" stroke-width="2.5" stroke-dasharray="4 4"/>`
    + `<path d="M126 74Q140 64 154 74V92Q152 108 140 114Q128 108 126 92Z" fill="${FAMILY.murmur}"/><path d="M131 86h7M143 86h7" stroke="#03070b" stroke-width="3"/>`
    + line('M14 352h20v16H10ZM52 356h22v12H48ZM88 350h18v18H84ZM166 354h22v14h-26ZM204 352h20v16h-24Z', 2.5, 0.8) + line('M270 372V132M262 132H292M262 160h8M262 188h8M262 216h8M262 244h8M262 272h8M262 300h8M262 328h8', 2, 0.7)
    + line('M20 14H92M20 26H74M210 14H282M232 26H282', 2, 0.5),
  // A desk from above: an open notebook with one page gone, a lamp, a pen and a cup.
  notebook: rings(80, 96)
    + `<circle cx="80" cy="96" r="104" fill="${warm}" opacity="0.13"/><path d="M36 74L80 40L124 74L108 116H52Z" fill="${warm}" opacity="0.9"/>` + line('M80 40V6M52 6H108', 4)
    + line('M26 178L148 162V352L26 372ZM148 162L276 182V376L148 352', 4) + line('M148 170V350', 6, 0.7)
    + line('M42 200L132 188M42 218L126 207M42 236L134 224M42 254L112 245M42 272L130 260M42 290L98 282', 2.5, 0.75) + line('M50 332q8 -26 16 -4t14 -8q6 -10 12 2t18 -8', 3) + line('M44 348L120 337', 2, 0.6)
    + line('M160 178L172 190L164 206L178 224L166 246L176 266L164 288L174 312L162 340', 3) + line('M196 196L262 206M190 214L262 224M200 232L262 242M194 250L250 258', 2, 0.35) + line('M204 300h16v16h-16zM204 328h16v16h-16z', 2.5, 0.7) + line('M208 307l4 5l9 -14', 3)
    + `<circle cx="236" cy="78" r="34" fill="none" stroke="${MINE}" stroke-width="4"/><circle cx="236" cy="78" r="25" fill="${MINE}" opacity="0.25"/>` + line('M268 68Q290 66 286 84Q282 98 264 94', 4) + line('M178 26H292V32H178Z', 2, 0.5)
    + line('M160 128L254 140L262 136L255 132L161 120Z', 2.5) + line('M12 392H120M180 392H290M6 300V384M292 210V300', 2, 0.5) + line('M14 150q10 -8 20 0t20 0', 2, 0.6),
  // A plan of one server, seen from above. The weak spots are ringed, and a heavy weight hangs in front.
  plans: rings(150, 214)
    + line('M10 10H290V390H10ZM18 18H282V382H18Z', 2, 0.6) + line('M44 60H118M150 60H256V170M256 206V342H176M140 342H44V244M44 208V60', 6)
    + line('M44 128H92M118 128H136V60M256 128H206V104M206 84V60M44 290H104V316M104 336V342M256 278H214V342M176 128H206', 3, 0.85)
    + `<circle cx="150" cy="214" r="34" fill="#03070b" stroke="${MINE}" stroke-width="4"/><circle cx="150" cy="214" r="22" fill="none" stroke="${MINE}" stroke-width="2"/><circle cx="150" cy="214" r="9" fill="${MINE}"/>`
    + line('M116 214H66M184 214H232M150 248V326M150 180V84', 2, 0.6)
    + [[134, 60], [256, 188], [44, 226], [158, 342], [105, 128], [206, 94]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="15" fill="none" stroke="${warm}" stroke-width="3" stroke-dasharray="7 4"/>`).join('')
    + line('M44 34H256M44 28V40M256 28V40M270 60V342M264 60H276M264 342H276M60 360H130M60 370H104M176 356H244V374H176ZM186 365H222', 2, 0.6)
    + line('M56 74h22M56 84h14M222 72h22M222 82h14M56 302h30M56 312h18M226 294h20M226 304h12M58 142h20M58 152h12M224 142h18', 2, 0.5)
    + `<path d="M92 0V236" stroke="${FAMILY.plumb}" stroke-width="2.5"/><path d="M78 236H106L101 262L92 294L83 262Z" fill="${FAMILY.plumb}"/>`,
  // Seven folders on a shelf. The last one lies open, with one page in it.
  seventh: rings(214, 262)
    + line('M8 150H292M8 160H292', 4) + [0, 1, 2, 3, 4, 5].map((i) => line(`M${16 + i * 38} 150V${38 + (i % 3) * 7}H${46 + i * 38}V150`, 3) + line(`M${22 + i * 38} ${58 + (i % 3) * 7}h18v24h-18z`, 2, 0.7) + line(Array.from({ length: i + 1 }, (_, k) => `M${21 + i * 38 + k * 4} 100v24`).join(''), 2, 0.9) + line(`M${22 + i * 38} ${138}h18`, 2, 0.5)).join('')
    + `<path d="M246 150V44H276V150" fill="none" stroke="${MINE}" stroke-width="3" stroke-dasharray="7 6"/>`
    + `<path d="M96 194L262 180V350L96 366Z" fill="${warm}" opacity="0.12"/>` + line('M88 200L176 190V362L88 374ZM176 190L268 200V372L176 362', 4) + line('M176 200V354', 5, 0.7)
    + `<path d="M190 214L254 220V346L190 340Z" fill="${MINE}" opacity="0.9"/><path d="M200 262L244 266M200 278L244 282M200 294L226 296" stroke="#03070b" stroke-width="4" stroke-linecap="round"/><path d="M200 236l10 1" stroke="#03070b" stroke-width="3"/>`
    + line('M100 220L164 212M100 238L164 230M100 256L164 248', 2, 0.3)
    + `<path d="M22 300L34 262H66L78 300Z" fill="${warm}"/>` + line('M50 262V238M50 300V374M26 376H74', 4) + `<path d="M22 300L4 392H112L78 300Z" fill="${warm}" opacity="0.15"/>`
    + line('M6 384H294', 3, 0.6) + line('M10 176h26M10 186h16M274 176h16M240 392h40', 2, 0.6) + line('M12 14H120M12 24H86M188 14H288M214 24H288', 2, 0.5),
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
  // A door of glass with ice in its corners, and two words on it.
  frost: rings(150, 130) + line('M52 252V14H248V252', 5) + line('M66 252V28H234V252', 2, 0.7) + line('M221 186v22', 5)
    + [[66, 28, 1, 1], [234, 28, -1, 1], [66, 248, 1, -1], [234, 248, -1, -1]].map(([x, y, a, b]) => line([[46, 8], [40, 26], [26, 38], [9, 44]].map(([dx, dy]) => `M${x} ${y}l${dx! * a!} ${dy! * b!}`).join('') + `M${x! + 26 * a!} ${y! + 5 * b!}l${4 * a!} ${12 * b!}M${x! + 23 * a!} ${y! + 15 * b!}l${12 * a!} ${-2 * b!}M${x! + 15 * a!} ${y! + 22 * b!}l${-2 * a!} ${12 * b!}`, 2, 0.75)).join('')
    + line('M108 114V88L124 114V88M134 88H150V114H134ZM160 88H178M169 88V114', 4)
    + line('M90 160V134H104V147H90L104 160M128 134H114V160H128M114 147H126M138 160L146 134L154 160M141 151H151M164 134V160Q180 160 180 147Q180 134 164 134M190 134L198 146L206 134M198 146V160', 4)
    + line('M112 118v14M166 118v22M196 164v18M94 164v10', 2, 0.5),
  // Stairs that go down, a rope, and a lamp on the last step.
  landing: rings(150, 130) + line('M8 58H70V96H116V134H162V172H208V210H292', 5) + line('M8 58V252M70 96V252M116 134V252M162 172V252M208 210V252', 2, 0.35)
    + `<path d="M244 152L212 210H288L262 152Z" fill="${warm}" opacity="0.22"/><path d="M238 152h30l-7 -20h-16z" fill="${warm}"/>` + line('M253 132v-10M253 152v52M240 208h26', 3.5)
    + `<path d="M34 40Q92 40 122 86T206 150" fill="none" stroke="${FAMILY.lintel}" stroke-width="4" stroke-dasharray="9 4"/><path d="M22 56V28Q34 18 46 28V56Z" fill="${FAMILY.lintel}"/>`,
  // One chair, one lamp, and someone small behind the back of the chair.
  light: `<circle cx="196" cy="86" r="84" fill="${warm}" opacity="0.09"/><circle cx="196" cy="86" r="62" fill="${warm}" opacity="0.1"/><circle cx="196" cy="86" r="40" fill="${warm}" opacity="0.14"/>`
    + `<path d="M166 98L182 58H210L226 98Z" fill="${warm}"/>` + line('M196 98V226M170 228H222M196 58V48', 4)
    + line('M10 232H290', 3, 0.6) + line('M76 232V96Q100 82 124 96V232M76 164H144V232M76 118H124M76 138H124', 5)
    + `<path d="M58 232Q46 214 52 194Q56 180 66 184V232Z" fill="${MINE}" opacity="0.85"/><circle cx="58" cy="198" r="2.4" fill="#03070b"/>`
    + line('M246 60H284V112H246ZM254 74H276M254 86H270M254 98H274', 2.5, 0.8) + line('M236 226L262 218M240 230L266 222', 3),
  // Asleep in its box.
  sleeper: rings(150, 150) + line('M66 126H234V222H66ZM66 126L46 98M234 126L254 98M46 98H112M254 98H188', 4) + solid('M112 98h76v62h-76z', 0.95)
    + `<path d="M124 124q8 7 16 0M160 124q8 7 16 0" fill="none" stroke="#03070b" stroke-width="4" stroke-linecap="round"/>` + line('M150 98V78', 3) + `<circle cx="150" cy="72" r="6" fill="${warm}"/>`
    + line('M84 180H216M84 196H180', 3, 0.7) + line('M200 72h14l-14 16h14M226 44h18l-18 20h18', 3, 0.8),
};

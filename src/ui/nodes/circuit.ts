import { sfx } from '../../app/sound';
import { CIRCUITS } from '../../content/puzzles';
import { PLACE_TEXT as T } from '../../content/story';
import { isFixed, isLit, links, lit, startCircuit, turn, widthOf } from '../../economy/puzzles';
import { el } from '../dom';
import type { Board } from '../place';

const END = [[0, -20], [20, 0], [0, 20], [-20, 0]] as const;

/** Every tap turns a piece of cable. Power runs on as far as they join. */
export const circuitBoard: Board = (id, say, done) => {
  const { source, lamps } = CIRCUITS[id]!;
  const width = widthOf(id);
  const start = startCircuit(id);
  let turns = start;
  let ended = false;
  const at = ([x, y]: [number, number]): number => y * width + x;
  const spins = start.map(() => 0);
  const pieces = start.map((_, i) => {
    const lamp = lamps.some((l) => at(l) === i);
    const cable = links(id, start, i).map((side) => `M0 0L${END[side]!.join(' ')}`).join('');
    const end = i === at(source) ? '<circle class="source" r="10"/>' : lamp ? '<circle class="lamp" r="9"/>' : '';
    const button = el('button', { type: 'button', disabled: isFixed(id, i) });
    button.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-20 -20 40 40"><path d="${cable}"/>${end}</svg>`;
    button.onclick = () => {
      if (ended) return;
      turns = turn(id, turns, i);
      spins[i]!++;
      sfx('piece');
      draw();
    };
    return button;
  });
  const board = el('div', { class: 'circuit' }, ...pieces);
  board.style.gridTemplateColumns = `repeat(${width}, 1fr)`;
  board.style.setProperty('--shape', String(width / (start.length / width)));
  board.style.aspectRatio = `${width} / ${start.length / width}`;

  const draw = (): void => {
    const on = lit(id, turns);
    pieces.forEach((button, i) => {
      button.classList.toggle('on', on[i]!);
      button.querySelector('svg')!.style.transform = `rotate(${spins[i]! * 90}deg)`;
      button.ariaLabel = T.piece(i === at(source) ? 'source' : lamps.some((l) => at(l) === i) ? 'lamp' : 'cable', on[i]!, links(id, turns, i));
    });
    const dark = lamps.filter((l) => !on[at(l)]).length;
    if (!isLit(id, turns)) return say(T.circuit(dark));
    ended = true;
    board.classList.add('whole');
    done();
  };
  draw();
  return board;
};

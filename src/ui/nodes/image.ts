import { sfx } from '../../app/sound';
import { IMAGES } from '../../content/puzzles';
import { PLACE_TEXT as T } from '../../content/story';
import { isWhole, startImage, swap } from '../../economy/puzzles';
import { PICTURES } from '../../render/pictures';
import { el } from '../dom';
import type { Board } from '../place';

const [WIDTH, HEIGHT] = [300, 400];

/** Tiles change places by a tap on one and then another, or by dragging. Right ones stay and join up. */
export const imageBoard: Board = (id, say, done) => {
  const { columns, rows } = IMAGES[id]!;
  const [w, h] = [WIDTH / columns, HEIGHT / rows];
  let tiles = startImage(id);
  let picked: number | null = null;
  let from: number | null = null;
  let finger = 0;
  const places = tiles.map((_, place) => {
    const button = el('button', { type: 'button' });
    button.dataset['tile'] = String(place);
    return button;
  });
  const board = el('div', { class: 'picture' }, ...places);
  board.style.gridTemplateColumns = `repeat(${columns}, 1fr)`;
  board.style.aspectRatio = `${WIDTH} / ${HEIGHT}`;

  const draw = (): void => places.forEach((button, place) => {
    const tile = tiles[place]!;
    if (button.dataset['shows'] !== String(tile)) {
      button.dataset['shows'] = String(tile);
      button.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${(tile % columns) * w} ${Math.floor(tile / columns) * h} ${w} ${h}" preserveAspectRatio="none">${PICTURES[id]}</svg>`;
    }
    const right = tile === place;
    button.className = right ? 'right' : place === picked ? 'picked' : '';
    button.disabled = right;
    button.ariaLabel = T.tile(place + 1, tile + 1, right);
  });
  const change = (a: number, b: number): void => {
    tiles = swap(tiles, a, b);
    sfx('piece');
    picked = null;
    draw();
    if (isWhole(tiles)) {
      board.classList.add('whole');
      done();
    } else say(T.image(tiles.filter((t, i) => t !== i).length));
  };
  const tap = (place: number): void => {
    if (picked === null || picked === place) {
      picked = picked === place ? null : place;
      draw();
    } else change(picked, place);
  };
  const placeAt = (x: number, y: number): number | null => {
    const button = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-tile]');
    return button && board.contains(button) ? Number(button.dataset['tile']) : null;
  };
  board.onpointerdown = (e) => {
    if (from !== null) return;
    from = placeAt(e.clientX, e.clientY);
    if (from !== null && tiles[from] === from) from = null;
    if (from === null) return;
    finger = e.pointerId;
    board.setPointerCapture(finger);
  };
  board.onpointerup = (e) => {
    if (e.pointerId !== finger) return;
    const [a, b] = [from, placeAt(e.clientX, e.clientY)];
    from = null;
    if (a === null || b === null) return;
    if (a === b) tap(a);
    else change(a, b);
  };
  board.onpointercancel = (e) => {
    if (e.pointerId === finger) from = null;
  };
  // Keyboards and screen readers send a click without a pointer.
  board.onclick = (e) => {
    const button = (e.target as HTMLElement).closest<HTMLElement>('[data-tile]');
    if (e.detail === 0 && button) tap(Number(button.dataset['tile']));
  };
  draw();
  say(T.image(tiles.length));
  return board;
};

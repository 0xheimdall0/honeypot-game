// Shared drawing parts for the still screens. Never shipped in the game.
const C = { void: '#03070b', mine: '#d3e9f7', quiet: '#8ba3b3', threat: '#ff4f5e',
  firewall: '#ffb454', hunter: '#dbe96a', decoy: '#b9a2ff', crypto: '#58d6bd', ghost: '#6fa8ff' };
// Agent silhouettes in a 40 x 40 box centered on 0,0. Solid mass first, thin detail second.
const AGENT = {
  lintel: ['firewall', '<path d="M-19-18H19V-9H15V18H7V-9H-7V18H-15V-9H-19Z" fill="currentColor"/><path d="M0-3L4 4 0 11-4 4Z" fill="currentColor"/>'],
  tine: ['hunter', '<path d="M0-20L4-6 3 20H-3L-4-6Z" fill="currentColor"/><path d="M-14-8L-10 2-3 9V14L-13 6ZM14-8L10 2 3 9V14L13 6Z" fill="currentColor"/>'],
  murmur: ['decoy', '<circle cx="0" cy="-8" r="9.500" fill="currentColor"/><circle cx="-10" cy="9" r="8" fill="none" stroke="currentColor" stroke-width="3"/><circle cx="10" cy="9" r="8" fill="none" stroke="currentColor" stroke-width="3"/>'],
  hasp: ['crypto', '<path d="M6-17H-17V6H-9V-9H6Z" fill="currentColor"/><path d="M-6 17H17V-6H9V9H-6Z" fill="currentColor"/><rect x="-3.500" y="-3.500" width="7" height="7" fill="currentColor"/>'],
  vesper: ['ghost', '<path d="M4-19A19 19 0 1 0 4 19A23 23 0 0 1 4-19Z" fill="currentColor"/><path d="M2-7H12M2 0H18M2 7H12" stroke="currentColor" stroke-width="3"/>'],
};
const agent = (n, x, y, k = 1, o = 1) => `<g transform="translate(${x} ${y}) scale(${k})" style="color:${C[AGENT[n][0]]}" opacity="${o}">${AGENT[n][1]}</g>`;
const pol = (x, y, r, deg) => [x + r * Math.cos(deg * Math.PI / 180), y + r * Math.sin(deg * Math.PI / 180)];
const arc = (x, y, r, a, b, attr) => { const [x1, y1] = pol(x, y, r, a), [x2, y2] = pol(x, y, r, b);
  return `<path d="M${x1} ${y1}A${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${x2} ${y2}" fill="none" ${attr}/>`; };
const rings = (x, y, list, o = 0.16) => list.map((r, i) => `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${C.mine}" opacity="${o * (1 - i / (list.length + 1))}"/>`).join('');
const text = (x, y, s, cls = '', attr = '') => `<text x="${x}" y="${y}" class="${cls}" ${attr}>${s}</text>`;
const draw = (s) => { document.body.innerHTML = `<svg viewBox="0 0 393 852" xmlns="http://www.w3.org/2000/svg">${s}</svg>`; };

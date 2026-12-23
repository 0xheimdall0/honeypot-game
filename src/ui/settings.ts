import { giveFile, takeFile } from '../app/files';
import { newSeed } from '../app/seed';
import { setVolume, volume } from '../app/sound';
import { MENU as T } from '../content/growth-text';
import { el } from './dom';
import { homePage } from './map';
import { action, choice, confirm, page, topBar, type Menu, type Screen } from './menu';

export const VERSION = `Honeypot ${__APP_VERSION__}, build ${__BUILD_NUMBER__}`;

const importSave = (menu: Menu): void => takeFile((text) => void menu.store.importText(text).then((result) => {
  if (result === 'ok') menu.go(homePage(menu));
  menu.say({ ok: T.imported, newer: T.importNewer, damaged: T.importBad, failed: T.notSaved }[result]);
}));
const startOver = (menu: Menu, back: Screen): Screen => confirm(menu, T.startOverTitle, T.startOverText, T.startOver, back, () => void menu.store.startOver(newSeed()).then((done) => (done ? menu.go(homePage(menu)) : menu.say(T.notSaved))));

export const settingsPage = (menu: Menu): Screen => {
  const sound = (name: string, of: 'music' | 'effects'): HTMLElement => choice(name, T.volumes.map((label, i): [string, number] => [label, i]), volume(of), (v) => {
    setVolume(of, v);
    menu.refresh();
  });
  const self: Screen = () => {
    const row = (label: string, text: string, onclick: () => void): HTMLElement => el('li', {}, action(label, onclick, true), el('p', { class: 'quiet', textContent: text }));
    return page('settings', topBar(menu, [T.network, homePage(menu)]),
      el('h1', { textContent: T.settings }),
      el('ul', { class: 'scroll' },
        el('li', {}, sound(T.music, 'music')), el('li', {}, sound(T.effects, 'effects')),
        row(T.export, T.exportText, () => void giveFile(menu.store.exportText()).then((done) => done && menu.say(T.exported), () => menu.say(T.notSaved))),
        row(T.import, T.importText, () => importSave(menu)),
        row(T.startOver, T.startOverText, () => menu.go(startOver(menu, self)))),
      el('p', { id: 'version', class: 'quiet', textContent: VERSION }));
  };
  return self;
};
/** Shown instead of the game when the save can't be used. */
export const problemPage = (menu: Menu): Screen => {
  const self: Screen = () => {
    const newer = menu.store.problem === 'newer';
    return page('ask', el('div', { class: 'middle' }, el('h1', { textContent: newer ? T.newerTitle : T.damagedTitle }), el('p', { textContent: newer ? T.newerText : T.damagedText })),
      el('div', { class: 'foot' }, action(T.import, () => importSave(menu)), action(T.startOver, () => menu.go(startOver(menu, self)), true)));
  };
  return self;
};

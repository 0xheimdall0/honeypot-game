import './style.css';
import { mountRadar } from './render/radar';

const host = document.querySelector<HTMLElement>('#radar')!;
document.querySelector('#version')!.textContent = `Honeypot ${__APP_VERSION__}, build ${__BUILD_NUMBER__}`;

mountRadar(host, { reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches }).catch((error: unknown) => {
  console.error(error);
  const message = document.createElement('p');
  message.textContent = 'The radar could not start. Close Honeypot and open it again.';
  host.replaceChildren(message);
});

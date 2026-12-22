import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

const NAME = 'honeypot-save.txt';

/** Hands a file to the player: the share sheet on the iPhone, a download in a browser. False when they cancel. Throws when it can't be written. */
export async function giveFile(text: string): Promise<boolean> {
  if (Capacitor.isNativePlatform()) {
    const { uri } = await Filesystem.writeFile({ path: NAME, data: text, directory: Directory.Cache, encoding: Encoding.UTF8 });
    try {
      await Share.share({ files: [uri] });
      return true;
    } catch {
      return false;
    }
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
  link.download = NAME;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
  return true;
}
/** Lets the player choose a file, and reads it. */
export function takeFile(onText: (text: string) => void): void {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.txt,text/plain'; // without it, iPhones also offer the camera
  input.onchange = () => void input.files?.[0]?.text().then(onText);
  input.click();
}

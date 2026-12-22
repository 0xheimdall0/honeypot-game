import { Preferences } from '@capacitor/preferences';

export interface DeviceStorage {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
}
/** The iPhone's own settings storage, or the browser's. */
export const deviceStorage: DeviceStorage = {
  get: async (key) => (await Preferences.get({ key })).value,
  set: (key, value) => Preferences.set({ key, value }),
};

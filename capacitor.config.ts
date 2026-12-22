import type { CapacitorConfig } from '@capacitor/cli';

// appId must never change: updates keep the save only while it stays the same.
const config: CapacitorConfig = {
  appId: 'dev.heimdall.honeypot',
  appName: 'Honeypot',
  webDir: 'dist',
  backgroundColor: '#03070b',
  ios: { contentInset: 'never', backgroundColor: '#03070b', scrollEnabled: false },
};

export default config;

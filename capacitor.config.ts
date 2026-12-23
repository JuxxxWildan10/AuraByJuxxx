import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.juxxx.aura',
  appName: 'Aura',
  webDir: 'dist',
  android: {
    allowMixedContent: true,
    backgroundColor: '#090D16'
  }
};

export default config;


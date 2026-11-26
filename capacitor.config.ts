import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.darkpath.maze',
  appName: 'DARKPATH',
  webDir: 'dist',
  backgroundColor: '#050610',
  android: {
    backgroundColor: '#050610',
    allowMixedContent: false,
  },
};

export default config;

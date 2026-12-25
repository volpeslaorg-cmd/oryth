import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.volpesla.oryth',
  appName: 'ORYTH',
  webDir: 'dist',
  backgroundColor: '#070b18',
  android: {
    backgroundColor: '#070b18',
    allowMixedContent: false,
  },
};

export default config;

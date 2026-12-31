import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.volpesla.oryth',
  appName: 'Oryth',
  webDir: 'dist',
  backgroundColor: '#030912',
  android: {
    backgroundColor: '#030912',
    allowMixedContent: false,
  },
};

export default config;

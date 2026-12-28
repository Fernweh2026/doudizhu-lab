import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.fernweh.doudizhulab',
  appName: '斗地主改良实验台',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  android: {
    backgroundColor: '#071614',
    allowMixedContent: false,
  },
};

export default config;

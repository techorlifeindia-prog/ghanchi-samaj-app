// [GSA-OPS-F-CAP] - Capacitor Android & Play Store Configuration
import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'in.kshatriyaghanchi.app',
  appName: 'Kshatriya Ghanchi',
  webDir: 'client/dist',
  server: {
    androidScheme: 'https',
  },
  plugins: {
    StatusBar: {
      overlaysWebView: false,
      style: 'DARK',
      backgroundColor: '#f8fafc',
    },
  },
};

export default config;

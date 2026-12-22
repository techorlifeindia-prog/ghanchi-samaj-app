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
    SystemBars: {
      initialViewportFitValueHint: 'cover',
      style: 'LIGHT',
    },
  },
};

export default config;

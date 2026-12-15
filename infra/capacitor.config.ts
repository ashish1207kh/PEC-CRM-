// Capacitor configuration for packaging the responsive Next.js CampusOne web app
// into an internal signed Android APK without Firebase or cloud dependencies.
const config = {
  appId: 'in.edu.prathyusha.campusone',
  appName: 'CampusOne',
  webDir: '../apps/web/out',
  server: {
    androidScheme: 'https',
    hostname: 'campusone.pec.local',
    cleartext: false,
  },
  android: {
    allowMixedContent: false,
  },
};

export default config;

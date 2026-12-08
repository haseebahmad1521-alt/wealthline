// Web build of the React Native app: React Native Web through Vite, styled by Uniwind (Tailwind) as on native.
import babel from '@rolldown/plugin-babel';
import tailwindcss from '@tailwindcss/vite';
import react, { reactCompilerPreset } from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { uniwind } from 'uniwind/vite';
import { defineConfig } from 'vite';

const extensions = ['.web.tsx', '.web.ts', '.web.mjs', '.web.js', '.tsx', '.ts', '.mjs', '.js', '.jsx', '.json'];
// TurboModule specs of native libraries (react-native-svg, reanimated...) call TurboModuleRegistry, which React Native
// Web lacks; the web code never uses them, so they load as empty modules.
const nativeSpecs = {
  name: 'native-specs',
  transform: (_code: string, id: string) => (/node_modules.*[\\/](fabric|specs)[\\/]Native\w*Module\.js$/.test(id) ? 'export default null;' : undefined),
};
// Vite's banner splits the port with colour codes, so tools reading the output find no address; add one plain line.
const plainAddress = {
  name: 'plain-address',
  configureServer(server: import('vite').ViteDevServer) {
    const print = server.printUrls;
    server.printUrls = () => {
      print();
      for (const url of server.resolvedUrls?.local ?? []) console.log(`Local: ${url}`);
    };
  },
};
// Pages serves the app under /app; build-pages.mjs sets the base. Dev runs at the root.
const base = (process.env.PUBLIC_BASE_URL ?? '').replace(/\/$/, '');

export default defineConfig(({ mode }) => ({
  base: `${base}/`,
  plugins: [
    { ...nativeSpecs, enforce: 'pre' as const },
    tailwindcss(),
    uniwind({ cssEntryFile: './src/global.css', dtsFile: './uniwind-types.d.ts' }),
    react(),
    babel({ presets: [reactCompilerPreset()] }),
    plainAddress,
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      // react-native-svg's web image lookup; Metro supplied this registry, React Native Web has the same one.
      '@react-native/assets-registry/registry': 'react-native-web/dist/modules/AssetRegistry',
    },
    extensions,
  },
  // The dev pre-bundler resolves on its own and needs the .web files too.
  optimizeDeps: { rolldownOptions: { resolve: { extensions }, plugins: [nativeSpecs] } },
  // The app reads its public client config from process.env, as React Native bundlers inline it.
  define: {
    __DEV__: JSON.stringify(mode !== 'production'),
    'process.env.PUBLIC_BASE_URL': JSON.stringify(base),
    'process.env.PUBLIC_SUPABASE_URL': JSON.stringify(process.env.PUBLIC_SUPABASE_URL),
    'process.env.PUBLIC_SUPABASE_PUBLISHABLE_KEY': JSON.stringify(process.env.PUBLIC_SUPABASE_PUBLISHABLE_KEY),
    'process.env.PUBLIC_CHAT_BRIDGE': JSON.stringify(process.env.PUBLIC_CHAT_BRIDGE),
    global: 'globalThis',
  },
  server: { port: 8081, strictPort: true, host: true },
  build: {
    outDir: 'dist',
    chunkSizeWarningLimit: 4000,
  },
}));

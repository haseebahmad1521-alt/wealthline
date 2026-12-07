// Metro (native bundles) with Uniwind (Tailwind for React Native), which HeroUI Native styles its components with.
const path = require('node:path');
const { getDefaultConfig } = require('@react-native/metro-config');

// Real path: Windows builds run from a short subst drive (path-length limit) and Metro must see one root.
const root = require('node:fs').realpathSync.native(__dirname);
const config = getDefaultConfig(root);
// The star catalogue (public/planet/stars.bin) is bundled as an asset.
config.resolver.assetExts.push('bin');
// Loaded from the real path too, so Uniwind recognises its own files.
const { withUniwindConfig } = require(require.resolve('uniwind/metro', { paths: [root] }));
if (root !== __dirname) config.watchFolders = [...config.watchFolders, __dirname];
// The '@/...' alias from tsconfig.json.
config.resolver.resolveRequest = (context, name, platform) =>
  context.resolveRequest(context, name.startsWith('@/') ? path.join(root, 'src', name.slice(2)) : name, platform);

const uniwind = withUniwindConfig(config, {
  cssEntryFile: './src/global.css',
  dtsFile: './uniwind-types.d.ts',
});
// Uniwind spots its own files by real path; a subst-drive origin would make it redirect its own react-native imports to itself.
if (root !== __dirname) {
  const resolve = uniwind.resolver.resolveRequest;
  uniwind.resolver.resolveRequest = (context, name, platform) => {
    const origin = context.originModulePath;
    const real = origin.startsWith(__dirname) ? path.join(root, path.relative(__dirname, origin)) : origin;
    return resolve(real === origin ? context : { ...context, originModulePath: real }, name, platform);
  };
}

module.exports = uniwind;

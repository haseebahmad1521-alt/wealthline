// React Native's core setup first: run lazily it would put back its own read-only URL over the polyfill below.
import 'react-native/Libraries/Core/InitializeCore';
// Full URL/URLSearchParams for supabase-js (Expo used to bundle this).
import 'react-native-url-polyfill/auto';
import { AppRegistry } from 'react-native';

import App from './src/app/_layout';

AppRegistry.registerComponent('main', () => App);

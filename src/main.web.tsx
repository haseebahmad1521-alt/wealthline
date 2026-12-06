// Web entry (Vite): the same root component as native, mounted into #root.
import { AppRegistry } from 'react-native';

import App from '@/app/_layout';

AppRegistry.registerComponent('main', () => App);
// React Native's types only know native root tags; React Native Web takes the element.
AppRegistry.runApplication('main', { rootTag: document.getElementById('root') as never, initialProps: {} });

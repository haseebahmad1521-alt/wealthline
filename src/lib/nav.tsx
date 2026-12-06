// Navigation helpers on React Navigation that keep the URL-style calls the screens already use
// (router.push('/person/x'), <Link href="/world">, useLocalSearchParams), so the screens did not have to change.
import {
  CommonActions,
  StackActions,
  createNavigationContainerRef,
  getPathFromState,
  getStateFromPath,
  useRoute,
  type LinkingOptions,
} from '@react-navigation/native';
import { Children, cloneElement, isValidElement, useSyncExternalStore, type ReactElement, type ReactNode } from 'react';
import { Platform, Text, type GestureResponderEvent, type TextProps } from 'react-native';

export { useFocusEffect } from '@react-navigation/native';
export { HeaderHeightContext } from '@react-navigation/elements';

export type Href = string | { pathname: string; params?: Record<string, string | undefined> };

export const navigationRef = createNavigationContainerRef();

// The GitHub Pages subpath (e.g. /app); empty in local dev and on native.
const BASE = Platform.OS === 'web' ? (process.env.EXPO_PUBLIC_BASE_URL ?? '').replace(/\/$/, '') : '';

const config = {
  // A profile or modal opened straight from a link still has the tabs under it, so Back has somewhere to go.
  initialRouteName: 'tabs',
  screens: {
    tabs: { path: '', screens: { index: '', world: 'world', projects: 'projects', watchlist: 'watchlist' } },
    person: 'person/:slug',
    account: 'account',
    admin: 'admin',
    fight: 'fight',
    compare: 'compare',
    notFound: '*',
  },
};

const strip = (path: string) => (BASE && path.startsWith(BASE) ? path.slice(BASE.length) || '/' : path);

export const linking: LinkingOptions<object> = {
  prefixes: ['wealthline://'],
  config: config as unknown as LinkingOptions<object>['config'],
  getStateFromPath: (path, options) => getStateFromPath(strip(path), options),
  getPathFromState: (state, options) => BASE + getPathFromState(state, options),
};

const toPath = (href: Href) => {
  if (typeof href === 'string') return href;
  const query = new URLSearchParams(Object.entries(href.params ?? {}).flatMap(([k, v]) => (v === undefined ? [] : [[k, v]]))).toString();
  return query ? `${href.pathname}?${query}` : href.pathname;
};

function go(href: Href, replace: boolean) {
  if (!navigationRef.isReady()) return;
  const route = getStateFromPath(toPath(href), config)?.routes.at(-1);
  if (!route) return;
  const tab = route.state?.routes[0];
  const params = (tab ? { screen: tab.name, params: tab.params } : route.params) as object | undefined;
  navigationRef.dispatch(
    // Tabs are always the bottom of the stack: go back down to them instead of stacking a second copy.
    route.name === 'tabs'
      ? StackActions.popTo('tabs', params)
      : replace
        ? StackActions.replace(route.name, params)
        : route.name === 'person'
          ? StackActions.push(route.name, params)
          : CommonActions.navigate(route.name, params),
  );
}

export const router = {
  push: (href: Href) => go(href, false),
  replace: (href: Href) => go(href, true),
  back: () => navigationRef.goBack(),
  canGoBack: () => navigationRef.isReady() && navigationRef.canGoBack(),
  /** Updates the focused screen's query; an undefined value drops that key from the address. */
  setParams: (params: Record<string, string | undefined>) => navigationRef.dispatch(CommonActions.setParams(params)),
};

export const useRouter = () => router;

export function useLocalSearchParams<T extends object>(): T {
  return (useRoute().params ?? {}) as T;
}

// The current address (path and query, without the base), kept in step by the NavigationContainer's onStateChange.
let location = { pathname: '/', query: '' };
const listeners = new Set<() => void>();
export function syncLocation() {
  const state = navigationRef.isReady() ? navigationRef.getRootState() : undefined;
  if (!state) return;
  const [pathname, query = ''] = getPathFromState(state, config).split('?');
  if (pathname === location.pathname && query === location.query) return;
  location = { pathname, query };
  listeners.forEach((l) => l());
}
const subscribe = (l: () => void) => (listeners.add(l), () => void listeners.delete(l));
export const useLocation = () => useSyncExternalStore(subscribe, () => location);
export const usePathname = () => useLocation().pathname;

type LinkProps = Omit<TextProps, 'onPress'> & {
  href: string;
  /** Pass the press (and, on the web, the address) to the single child instead of wrapping it in text. */
  asChild?: boolean;
  onPress?: (e: GestureResponderEvent) => void;
  children?: ReactNode;
};

/** An in-app link: a real <a href> on the web (so it can open in a new tab), a press on native. */
export function Link({ href, asChild, onPress, children, ...rest }: LinkProps) {
  const webHref = Platform.OS === 'web' ? BASE + href : undefined;
  const press = (e: GestureResponderEvent) => {
    onPress?.(e);
    const n = e?.nativeEvent as unknown as { metaKey?: boolean; ctrlKey?: boolean; shiftKey?: boolean; button?: number } | undefined;
    // Let the browser handle modifier clicks (new tab or window).
    if (Platform.OS === 'web' && n && (n.metaKey || n.ctrlKey || n.shiftKey || (n.button ?? 0) !== 0)) return;
    e?.preventDefault?.();
    router.push(href);
  };
  if (asChild && isValidElement(children)) {
    return cloneElement(Children.only(children) as ReactElement<Record<string, unknown>>, { href: webHref, onPress: press });
  }
  return (
    <Text {...rest} {...({ href: webHref } as object)} onPress={press}>
      {children}
    </Text>
  );
}

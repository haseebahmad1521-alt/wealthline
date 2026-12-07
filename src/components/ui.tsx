import { useFocusEffect } from '@/lib/nav';
import { HeaderHeightContext } from '@/lib/nav';
import { useCallback, useContext, useId, useRef, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
  useWindowDimensions,
} from 'react-native';

import { Glass } from '@/components/glass';
import { direction, formatDate, formatTime, percent } from '@/lib/format';
import { portraitAt, portraitPx } from '@/lib/portrait';
import { monogramSvg } from '@/lib/monogram';
import { SvgXml } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMoney } from '@/lib/currency';
import { reportScroll, scene, type CameraAngle } from '@/lib/scene';
import type { LiveStatus } from '@/lib/live';
import { color, contentWidth, desktopBreakpoint, radius, space, type } from '@/theme';

/** Symbol names. Icon draws the Material Symbols (android/web) name on every platform; the iOS SF Symbol names are unused for now. */
export type IconName = { ios: string; android: string; web: string };
export const icons = {
  up: { ios: 'arrowtriangle.up.fill', android: 'arrow_drop_up', web: 'arrow_drop_up' },
  down: { ios: 'arrowtriangle.down.fill', android: 'arrow_drop_down', web: 'arrow_drop_down' },
  flat: { ios: 'minus', android: 'remove', web: 'remove' },
  star: { ios: 'star', android: 'star', web: 'star' },
  starFill: { ios: 'star.fill', android: 'star', web: 'star' },
  chevron: { ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' },
  link: { ios: 'arrow.up.right', android: 'open_in_new', web: 'open_in_new' },
  rankings: { ios: 'chart.bar.fill', android: 'leaderboard', web: 'leaderboard' },
  people: { ios: 'person.2.fill', android: 'group', web: 'group' },
  projects: { ios: 'sparkles', android: 'rocket_launch', web: 'rocket_launch' },
  world: { ios: 'globe', android: 'public', web: 'public' },
  filter: { ios: 'line.3.horizontal.decrease', android: 'tune', web: 'tune' },
  plus: { ios: 'plus', android: 'add', web: 'add' },
  minus: { ios: 'minus', android: 'remove', web: 'remove' },
  check: { ios: 'checkmark', android: 'check', web: 'check' },
  close: { ios: 'xmark', android: 'close', web: 'close' },
  search: { ios: 'magnifyingglass', android: 'search', web: 'search' },
  send: { ios: 'arrow.up', android: 'arrow_upward', web: 'arrow_upward' },
  sparkle: { ios: 'sparkle', android: 'auto_awesome', web: 'auto_awesome' },
  seen: { ios: 'checkmark', android: 'done_all', web: 'done_all' },
  warning: { ios: 'exclamationmark.triangle.fill', android: 'warning', web: 'warning' },
  play: { ios: 'play.fill', android: 'play_arrow', web: 'play_arrow' },
  pause: { ios: 'pause.fill', android: 'pause', web: 'pause' },
  replay: { ios: 'arrow.counterclockwise', android: 'replay', web: 'replay' },
} satisfies Record<string, IconName>;

// Material Symbols code points for the names in use; the font is loaded with Inter in the root layout.
const glyphs: Record<string, number> = {
  add: 0xe145, add_box: 0xe146, arrow_drop_down: 0xe5c5, arrow_drop_up: 0xe5c7, arrow_upward: 0xe5d8, auto_awesome: 0xe65f,
  check: 0xe5ca, chevron_right: 0xe5cc, close: 0xe5cd, done_all: 0xe877, group: 0xe7ef, ios_share: 0xe6b8, leaderboard: 0xf20c,
  open_in_new: 0xe89e, pause: 0xe034, play_arrow: 0xe037, public: 0xe80b, remove: 0xe15b, replay: 0xe042, rocket_launch: 0xeb9b,
  search: 0xe8b6, star: 0xe838, tune: 0xe429, warning: 0xe002,
};

export function Icon({ name, size = 16, tint = color.text }: { name: IconName; size?: number; tint?: string }) {
  const code = glyphs[name.android];
  return (
    <View style={{ width: size, height: size }} accessibilityElementsHidden importantForAccessibility="no" aria-hidden>
      {code ? (
        <Text style={{ fontFamily: 'MaterialSymbols_400Regular', fontSize: size, lineHeight: size, color: tint }}>{String.fromCharCode(code)}</Text>
      ) : null}
    </View>
  );
}

/** Scrollable page body, centered at the desktop content width. */
export function Screen({ children, scroll = true, angle = 'home' }: { children: ReactNode; scroll?: boolean; /** The planet camera's angle for this page. */ angle?: CameraAngle }) {
  const inner = <View style={styles.inner}>{children}</View>;
  // Phones on the web: room at the bottom so the last items scroll clear of the floating tab bar.
  const floatingBar = Platform.OS === 'web' && useWindowDimensions().width < desktopBreakpoint;
  // Under a transparent header (profiles, account): start below it; content then scrolls up beneath its frost.
  const header = useContext(HeaderHeightContext) ?? 0;
  // iOS insets scroll content for the status bar itself (contentInsetAdjustmentBehavior); Android needs it here.
  const statusBar = Platform.OS === 'android' ? useSafeAreaInsets().top : 0;
  const content = [styles.screenContent, { paddingTop: (header > 0 ? header : statusBar) + space.md }, floatingBar && { paddingBottom: 112 }];
  // Tabs stay mounted, each with its own scroll: when this screen comes back into view, the camera returns to its spot.
  const at = useRef({ y: 0, max: 0, viewport: 0 });
  useFocusEffect(
    useCallback(() => {
      scene.angle = angle;
      scene.invalidate?.();
      reportScroll(at.current.y, at.current.max, at.current.viewport, performance.now(), true);
    }, [angle]),
  );
  return scroll ? (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={content}
      contentInsetAdjustmentBehavior="automatic"
      // The planet's camera follows the scroll: top of the page is high in space, the bottom near the horizon.
      scrollEventThrottle={16}
      onScroll={({ nativeEvent: e }) => {
        at.current = { y: e.contentOffset.y, max: e.contentSize.height - e.layoutMeasurement.height, viewport: e.layoutMeasurement.height };
        reportScroll(at.current.y, at.current.max, at.current.viewport);
      }}>
      {inner}
    </ScrollView>
  ) : (
    <View style={[styles.screen, content]}>{inner}</View>
  );
}

/** Page and section headings. The owner's headings end in a period: pass the text with it. */
export function Heading({ children, level = 1 }: { children: string; level?: 1 | 2 }) {
  return (
    <Text accessibilityRole="header" style={level === 1 ? styles.h1 : styles.h2}>
      {children}
    </Text>
  );
}

export function Body({ children, secondary, style }: { children: ReactNode; secondary?: boolean; style?: StyleProp<TextStyle> }) {
  return <Text style={[type.body, textShadow, { color: secondary ? color.textSecondary : color.text }, style]}>{children}</Text>;
}

export function Caption({ children, style, numberOfLines }: { children: ReactNode; style?: StyleProp<TextStyle>; numberOfLines?: number }) {
  return <Text numberOfLines={numberOfLines} style={[type.caption, textShadow, { color: color.textSecondary }, style]}>{children}</Text>;
}

/** A Liquid Glass panel over the planet scene. */
export function Surface({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <Glass style={style}>{children}</Glass>;
}

/** Change with a drawn direction icon and a spoken direction; color is never the only signal. */
/** `compact` shows only the percentage (narrow lists); the spoken label always carries both. */
export function Change({ delta, base, size = 15, compact }: { delta: number; base: number; size?: number; compact?: boolean }) {
  const d = direction(delta);
  const { format } = useMoney();
  const tint = delta > 0 ? color.gain : delta < 0 ? color.loss : color.textSecondary;
  return (
    <View
      style={styles.row}
      accessible
      accessibilityLabel={`${d.word} ${format(Math.abs(delta))}, ${percent(delta, base)}`}>
      <Icon name={delta > 0 ? icons.up : delta < 0 ? icons.down : icons.flat} size={size + 3} tint={tint} />
      <Text style={[type.number, { color: tint, fontSize: size }]}>
        {compact ? percent(delta, base) : `${format(Math.abs(delta))} · ${percent(delta, base)}`}
      </Text>
    </View>
  );
}

const provenanceCopy: Record<LiveStatus, (at: number | null) => string> = {
  projected: (at) => `Projected from market data up to ${at ? formatTime(new Date(at)) : '—'}`,
  observed: (at) => `Observed ${at ? formatTime(new Date(at)) : ''}`,
  stale: (at) => `Estimate as of ${at ? formatDate(new Date(at)) : '—'}`,
  none: () => 'No estimate yet',
};

/** The signature move: every headline value says where it came from. */
export function Provenance({ status, at }: { status: LiveStatus; at: number | null }) {
  const live = status === 'projected' || status === 'observed';
  return (
    <View style={[styles.chip, live && styles.chipLive]}>
      {live && <View style={styles.liveDot} />}
      <Text style={[type.caption, { color: live ? color.text : color.textSecondary }]}>
        {provenanceCopy[status](at)}
      </Text>
    </View>
  );
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled,
  loading,
  icon,
}: {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary';
  disabled?: boolean;
  loading?: boolean;
  icon?: IconName;
}) {
  const primary = variant === 'primary';
  const fg = primary ? color.onAction : color.action;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        primary ? styles.buttonPrimary : styles.buttonSecondary,
        (disabled || loading) && styles.disabled,
        pressed && styles.pressed,
      ]}>
      {loading ? <ActivityIndicator color={fg} /> : icon ? <Icon name={icon} tint={fg} size={18} /> : null}
      <Text style={[type.headline, { color: fg }]}>{label}</Text>
    </Pressable>
  );
}

export function Portrait({ uri, name, size, rounded }: { uri: string | null; name: string; size: number; rounded?: number }) {
  const r = rounded ?? size / 2;
  const uid = useId();
  // A display-sized thumbnail; the original only if the thumbnail can't be had.
  const [full, setFull] = useState(false);
  // Cover the square but keep the top of the photo (faces), which a plain Image's cover would crop from the centre.
  const [aspect, setAspect] = useState(1);
  const w = aspect > 1 ? size * aspect : size;
  const h = aspect > 1 ? size : size / aspect;
  return uri ? (
    <View style={{ width: size, height: size, borderRadius: r, overflow: 'hidden', backgroundColor: color.fill }}>
      <Image
        source={{ uri: full ? uri : portraitAt(uri, portraitPx(size)) }}
        onError={full ? undefined : () => setFull(true)}
        onLoad={(e) => {
          const s = e.nativeEvent.source;
          if (s?.width && s?.height) setAspect(s.width / s.height);
        }}
        style={{ position: 'absolute', top: 0, left: (size - w) / 2, width: w, height: h }}
        accessibilityLabel={`Portrait of ${name}`}
      />
    </View>
  ) : (
    <View style={{ width: size, height: size, borderRadius: r, overflow: 'hidden' }} accessible accessibilityRole="image" accessibilityLabel={name}>
      <SvgXml xml={monogramSvg(name, uid)} width={size} height={size} />
    </View>
  );
}

/** Wraps a portrait so a tap shows the whole picture in a plain modal; any tap closes it. */
export function PortraitZoom({ uri, name, children }: { uri: string | null; name: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  if (!uri) return <>{children}</>;
  return (
    <>
      <Pressable accessibilityRole="imagebutton" accessibilityLabel={`Show the full portrait of ${name}`} onPress={() => setOpen(true)}>
        {children}
      </Pressable>
      {open && (
        <Modal transparent visible animationType="fade" onRequestClose={() => setOpen(false)}>
          <Pressable accessibilityRole="button" accessibilityLabel="Close portrait" onPress={() => setOpen(false)} style={styles.zoom}>
            <Image source={{ uri: portraitAt(uri, 960) }} style={styles.zoomImage} resizeMode="contain" accessibilityLabel={`Portrait of ${name}`} />
          </Pressable>
        </Modal>
      )}
    </>
  );
}

/** Loading, error (with retry), and empty states share one quiet layout. */
export function StateView({
  loading,
  error,
  onRetry,
  empty,
}: {
  loading?: boolean;
  error?: unknown;
  onRetry?: () => void;
  empty?: { title: string; body: string; action?: ReactNode };
}) {
  if (loading) {
    return (
      <View style={styles.state} accessibilityLabel="Loading">
        <ActivityIndicator color={color.textSecondary} />
      </View>
    );
  }
  if (error) {
    const message = error instanceof Error ? error.message : 'Something went wrong.';
    return (
      <View style={styles.state}>
        <Text style={[type.headline, { color: color.text }]}>Couldn’t load this.</Text>
        <Body secondary style={styles.center}>{message}</Body>
        {onRetry && (
          <View>
            <Button label="Try again" variant="secondary" onPress={onRetry} />
          </View>
        )}
      </View>
    );
  }
  if (empty) {
    return (
      <View style={styles.state}>
        <Text style={[type.headline, { color: color.text }]}>{empty.title}</Text>
        <Body secondary style={styles.center}>{empty.body}</Body>
        {empty.action}
      </View>
    );
  }
  return null;
}

export const minTouch = Platform.OS === 'android' ? 48 : 44;

const headingShadow = { textShadowColor: 'rgba(0,0,0,0.65)', textShadowRadius: 14, textShadowOffset: { width: 0, height: 1 } };
// Body copy that can sit straight on the planet (captions under the globe, page intros): a fainter shadow keeps it
// legible over the bright limb; on glass it's barely visible.
const textShadow = { textShadowColor: 'rgba(0,0,0,0.85)', textShadowRadius: 6, textShadowOffset: { width: 0, height: 1 } };

const styles = StyleSheet.create({
  // Transparent so the planet scene behind every screen shows through.
  screen: { flex: 1, backgroundColor: 'transparent' },
  screenContent: { paddingHorizontal: space.md, paddingTop: space.md, paddingBottom: space.xxl },
  inner: { width: '100%', maxWidth: contentWidth, alignSelf: 'center', gap: space.lg },
  // Headings sit straight on the planet (no glass): a soft shadow keeps them readable over the bright limb.
  h1: { ...type.display, color: color.text, marginTop: space.sm, ...headingShadow },
  h2: { ...type.title, fontSize: 22, lineHeight: 28, color: color.text, marginTop: space.md, ...headingShadow },
  row: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
    backgroundColor: color.fill,
  },
  chipLive: { backgroundColor: color.gainTint },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: color.gain },
  button: {
    minHeight: minTouch,
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    alignSelf: 'flex-start',
  },
  buttonPrimary: { backgroundColor: color.action },
  buttonSecondary: { backgroundColor: color.actionTint },
  disabled: { opacity: 0.45 },
  pressed: { opacity: 0.75 },
  zoom: { flex: 1, backgroundColor: 'rgba(0,0,0,0.85)', padding: space.lg, justifyContent: 'center', alignItems: 'center' },
  zoomImage: { width: '100%', height: '100%' },
  state: { alignItems: 'center', gap: space.md, paddingVertical: space.xxl, paddingHorizontal: space.lg },
  center: { textAlign: 'center', maxWidth: 420 },
});


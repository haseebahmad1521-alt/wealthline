// Game-like Rankings pieces (owner's direction, Nov 1, 2026): podium, the day's movers, closest races, overtakes and
// rank-move badges. All numbers come from recorded values via lib/arena.ts; motion is entrance only, never data.
import { Link } from '@/lib/nav';
import { Chip } from 'heroui-native';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { Glass } from '@/components/glass';
import { Caption, Change, Heading, Icon, Portrait, icons } from '@/components/ui';
import covariance from '@/data/covariance.json';
import { closestRaces, overtakes, topMovers } from '@/lib/arena';
import { useMoney } from '@/lib/currency';
import type { Person } from '@/lib/data';
import { formatDate } from '@/lib/format';
import { overtakeChance, passText, type Covariance } from '@/lib/races';
import { weekEnd } from '@/lib/why';
import { scene } from '@/lib/scene';
import { useWorld } from '@/lib/world';
import { color, radius, space, type } from '@/theme';

// Medal tones for ranks 1–3 (game layer only; text on them stays dark or white at AA contrast).
export const MEDAL = ['#C9971C', '#8A96A3', '#A8653A'] as const;
/** Numbers on a medal: dark, because the bright band of the sheen makes white numbers unreadable (owner, Nov 25). */
export const ON_METAL = '#16130D';
const onMetalText = { color: ON_METAL, textShadowColor: 'rgba(255,255,255,0.35)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 1 };

// Metallic sheen for the medals (owner, Nov 16): a brushed-metal gradient with a bright band across it, gold, silver and
// bronze. MEDAL stays the flat fallback (and the colour where a gradient can't be drawn).
const SHEEN = [
  'linear-gradient(135deg, #F6DE8A 0%, #C9971C 34%, #FFF3BF 50%, #B8860B 66%, #7E5A0C 100%)',
  'linear-gradient(135deg, #EEF2F6 0%, #8A96A3 34%, #FFFFFF 50%, #7D8894 66%, #4E5862 100%)',
  'linear-gradient(135deg, #F2C49C 0%, #A8653A 34%, #FFDCC0 50%, #96552C 66%, #5E3218 100%)',
] as const;

/** The metal fill for rank `place` (1–3): a gradient where supported, the flat medal tone otherwise. */
export function metal(place: number): object {
  const i = place - 1;
  if (i < 0 || i > 2) return {};
  return { backgroundColor: MEDAL[i], experimental_backgroundImage: SHEEN[i], backgroundImage: SHEEN[i] };
}

/**
 * Entrance: rises and fades in once, staggered by `i`. React Native's Animated (Reanimated's layout animations stayed
 * stuck at their start state on web). Already visible when reduced motion is on.
 */
export function Rise({ i = 0, children, style, from = 24 }: { i?: number; children: ReactNode; style?: StyleProp<ViewStyle>; from?: number }) {
  const [reduce, setReduce] = useState(false);
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled().then((r) => {
      if (!alive) return;
      setReduce(r);
      if (r) t.setValue(1);
      else Animated.timing(t, { toValue: 1, duration: 520, delay: i * 90, easing: Easing.out(Easing.back(1.4)), useNativeDriver: false }).start();
    }, () => t.setValue(1));
    return () => {
      alive = false;
    };
  }, [i, t]);
  const motion = reduce ? null : { opacity: t.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 1, 1] }), transform: [{ translateY: t.interpolate({ inputRange: [0, 1], outputRange: [from, 0] }) }] };
  return <Animated.View style={[style, motion]}>{children}</Animated.View>;
}

/** ▲ 2 / ▼ 1 places since the previous values; nothing when unchanged or unknown. */
export function RankMove({ places, compact }: { places: number | undefined; compact?: boolean }) {
  if (!places) return null;
  const up = places > 0;
  return (
    <View
      style={[styles.move, { backgroundColor: up ? color.gainTint : color.lossTint }]}
      accessible
      accessibilityLabel={`${up ? 'Up' : 'Down'} ${Math.abs(places)} ${Math.abs(places) === 1 ? 'place' : 'places'}`}>
      <Icon name={up ? icons.up : icons.down} size={compact ? 13 : 15} tint={up ? color.gain : color.loss} />
      <Text style={[type.number, { fontSize: compact ? 12 : 13, color: up ? color.gain : color.loss }]}>{Math.abs(places)}</Text>
    </View>
  );
}

// How far the pillars run on below their numbers before they have faded out (native; the web draws them in 3D).
const RUN = 150;
const web = Platform.OS === 'web';
// Web: taller steps lift the 3D pillar tops clear of the section below, so the numbers on their fronts show.
export const LIFT = web ? 60 : 0;

// Web: the name block leans back about half as far as the 3D pillars, so it shares their perspective and stays readable.
// The vanishing point is under the middle pillar, so the side columns lean in like the pillars do.
const TILT = '-9deg';
const VANISH = 120;
/** Web: a soft shadow on the 3D pillar's top, under the name block standing on it. */
export const Blob = () => (web ? <View pointerEvents="none" style={styles.blob} /> : null);

/** Web: a dark pill keeps the bottom line of a name block readable where it hovers over the pale metal top. */
export const Pill = ({ children }: { children: ReactNode }) => <View style={web ? styles.pill : null}>{children}</View>;

/** Web: tilt a podium name block back; `shift` is its column's distance from the middle column. */
export const leanBack = (shift: number) =>
  web ? { transformOrigin: 'center bottom', transform: [{ translateX: shift }, { translateY: VANISH }, { perspective: 1000 }, { rotateX: TILT }, { translateY: -VANISH }, { translateX: -shift }] } : null;

function Step({ person, place, height, i, shift, big }: { person: Person; place: number; height: number; i: number; shift: number; big: boolean }) {
  const money = useMoney();
  const delta = person.net_worth_usd != null && person.prev_net_worth_usd != null ? person.net_worth_usd - person.prev_net_worth_usd : null;
  const size = (place === 1 ? 76 : 58) * (big ? 1.3 : 1);
  return (
    <Link href={`/person/${person.slug}`} asChild>
      <Pressable accessibilityRole="link" accessibilityLabel={`Number ${place}, ${person.name}, ${person.net_worth_usd != null ? money.format(person.net_worth_usd) : ''}`} style={styles.step}>
        <Rise i={i + 3} from={12}>
          <View style={[styles.stepTop, leanBack(shift)]}>
          <View style={[styles.ring, metal(place), { borderRadius: (size + 8) / 2 }]}>
            <Portrait uri={person.portrait_url} name={person.name} size={size} />
          </View>
          <Text style={[type.headline, styles.center, styles.lifted, { color: color.text }]} numberOfLines={2}>
            {person.name.replace(/ & family$/, '')}
          </Text>
          {person.net_worth_usd != null && <Text style={[type.number, styles.lifted, { color: color.text, fontSize: place === 1 ? 18 : 15 }]}>{money.format(person.net_worth_usd)}</Text>}
          {delta != null && <Pill>{delta === 0 ? <Caption>No change</Caption> : <Change delta={delta} base={person.prev_net_worth_usd!} size={12} compact />}</Pill>}
          </View>
        </Rise>
        {/* Web: the planet scene draws this step as a 3D pillar running down to Earth; native ends it cleanly. */}
        <Rise i={i} from={height} style={[styles.pedestal, web ? [styles.narrow, { height }] : [metal(place), { height: height + RUN }]]}>
          <Blob />
          {web && <View ref={(el) => void (scene.podium[place - 1] = el as unknown as HTMLElement | null)} onLayout={() => scene.invalidate?.()} style={StyleSheet.absoluteFill} pointerEvents="none" />}
          {!web && <Text style={[styles.pedestalText, { lineHeight: height }]}>{place}</Text>}
        </Rise>
      </Pressable>
    </Link>
  );
}

/** Top three on a podium: #2, #1 (tallest), #3. */
export function Podium({ people }: { people: Person[] }) {
  const top = people.filter((p) => p.rank != null && p.rank <= 3).sort((a, b) => a.rank! - b.rank!);
  // Distance between column centres, for the shared vanishing point.
  const [col, setCol] = useState(0);
  if (top.length < 3) return null;
  // Wide columns (desktop): bigger portraits.
  const big = col > 200;
  return (
    <View style={[styles.podium, web && styles.podiumWeb]} accessibilityRole="list" accessibilityLabel="Top three" onLayout={(e) => setCol((e.nativeEvent.layout.width + space.sm) / 3)}>
      <Step person={top[1]} place={2} height={74 + LIFT} i={1} shift={col} big={big} />
      <Step person={top[0]} place={1} height={104 + LIFT} i={0} shift={0} big={big} />
      <Step person={top[2]} place={3} height={56 + LIFT} i={2} shift={-col} big={big} />
    </View>
  );
}

function MoverCard({ title, person, delta, base, up }: { title: string; person: Person; delta: number; base: number; up: boolean }) {
  return (
    <Link href={`/person/${person.slug}`} asChild>
      <Pressable accessibilityRole="link" style={styles.moverCell}>
        <Glass radius={radius.md} style={[styles.mover, { borderColor: up ? color.gain : color.loss }]}>
          <Chip size="sm" variant="soft" color={up ? 'success' : 'danger'}>
            <Chip.Label>{title}</Chip.Label>
          </Chip>
          <View style={styles.moverWho}>
            <Portrait uri={person.portrait_url} name={person.name} size={40} />
            <Text style={[type.headline, styles.flex, { color: color.text }]} numberOfLines={2}>
              {person.name.replace(/ & family$/, '')}
            </Text>
          </View>
          <Change delta={delta} base={base} size={16} />
        </Glass>
      </Pressable>
    </Link>
  );
}

/** The biggest gain and drop since the previous values. */
export function Movers({ people }: { people: Person[] }) {
  const { up, down } = topMovers(people);
  if (!up && !down) return null;
  const since = (up ?? down)!.person.prev_as_of;
  return (
    <View style={styles.section}>
      <View style={styles.headRow}>
        <Heading level={2}>Today’s movers.</Heading>
        {since && <Caption>since {formatDate(since)}</Caption>}
      </View>
      <View style={styles.pair}>
        {up && <MoverCard title="Biggest gain" person={up.person} delta={up.delta} base={up.base} up />}
        {down && <MoverCard title="Biggest drop" person={down.person} delta={down.delta} base={down.base} up={false} />}
      </View>
    </View>
  );
}

/** Neighbours with the smallest gaps: a tug-of-war bar per pair. */
export function Races({ people }: { people: Person[] }) {
  const money = useMoney();
  const races = closestRaces(people);
  const world = useWorld();
  // Each person's recorded listed stakes in dollars, by company: the part of a fortune that swings with share prices.
  const stakes = useMemo(
    () => new Map((world.data ?? []).map((e) => [e.person.id, new Map(e.stakes.filter((s) => s.value).map((s) => [s.company.id, s.value!]))])),
    [world.data],
  );
  const chanceOf = (leader: string, chaser: string, gap: number) => overtakeChance(gap, stakes.get(leader) ?? new Map(), stakes.get(chaser) ?? new Map(), covariance as Covariance);
  if (!races.length) return null;
  const chances = races.map((r) => chanceOf(r.leader.id, r.chaser.id, r.gap));
  return (
    <View style={styles.section}>
      <Heading level={2}>Closest races.</Heading>
      <Glass style={styles.list}>
        {races.map((r, i) => (
          <Rise key={`${r.leader.id}:${r.chaser.id}`} i={i} style={[styles.race, i > 0 && styles.sep]}>
            <View
              style={styles.raceRow}
              accessible
              accessibilityLabel={`Number ${r.rank} ${r.leader.name} leads number ${r.rank + 1} ${r.chaser.name} by ${money.format(r.gap)}${chances[i] != null ? `; ${passText(chances[i]!)}, from share-price swings` : ''}`}>
              <Portrait uri={r.leader.portrait_url} name={r.leader.name} size={34} />
              <View style={styles.flex}>
                <View style={styles.raceNames}>
                  <Text style={[type.headline, styles.flex, { color: color.text, fontSize: 15 }]} numberOfLines={2}>
                    #{r.rank} {r.leader.name.replace(/ & family$/, '')}
                  </Text>
                  <Text style={[type.headline, styles.flex, styles.right, { color: color.text, fontSize: 15 }]} numberOfLines={2}>
                    #{r.rank + 1} {r.chaser.name.replace(/ & family$/, '')}
                  </Text>
                </View>
                <View style={styles.tug}>
                  <View style={[styles.tugLeft, { flex: r.share }]} />
                  <View style={[styles.tugRight, { flex: 1 - r.share }]} />
                </View>
                <Caption style={styles.centerText}>
                  {money.format(r.gap)} apart
                  {chances[i] != null ? ` · ${passText(chances[i]!)}` : ''}
                </Caption>
              </View>
              <Portrait uri={r.chaser.portrait_url} name={r.chaser.name} size={34} />
            </View>
          </Rise>
        ))}
      </Glass>
      {chances.some((c) => c != null) && (
        <Caption>
          Chance of a pass: how far ordinary share-price swings could move the gap in a month, from each person’s recorded listed stakes only (other assets held still), with swings measured over the three years to{' '}
          {formatDate(`${weekEnd(covariance.window.to)}T12:00:00Z`)} and checked against past four-week moves. It says how much the gap can move, not which way. A model estimate, not a forecast or advice.
        </Caption>
      )}
    </View>
  );
}

/** Who passed whom since the previous values. */
export function Overtakes({ people }: { people: Person[] }) {
  const money = useMoney();
  const list = overtakes(people).slice(0, 5);
  if (!list.length) return null;
  return (
    <View style={styles.section}>
      <Heading level={2}>Overtakes.</Heading>
      <Glass style={styles.list}>
        {list.map((o, i) => (
          <View key={`${o.winner.id}:${o.passed.id}`} style={[styles.raceRow, styles.race, i > 0 && styles.sep]} accessible>
            <Icon name={icons.up} size={20} tint={color.gain} />
            <Portrait uri={o.winner.portrait_url} name={o.winner.name} size={30} />
            <Text style={[type.body, styles.flex, { color: color.text }]}>
              <Text style={{ fontFamily: type.headline.fontFamily }}>{o.winner.name.replace(/ & family$/, '')}</Text> passed {o.passed.name.replace(/ & family$/, '')}
            </Text>
            <Caption>+{money.format(o.gap)}</Caption>
          </View>
        ))}
      </Glass>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  center: { textAlign: 'center' },
  centerText: { textAlign: 'center' },
  right: { textAlign: 'right' },
  section: { gap: space.sm },
  headRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: space.sm },
  podiumCard: { paddingTop: space.lg, paddingHorizontal: space.sm, paddingBottom: 0, overflow: 'hidden', borderRadius: radius.lg },
  podium: { flexDirection: 'row', alignItems: 'flex-end', gap: space.sm, paddingTop: space.md },
  // Web desktop: the three pillars stand closer together than the full content width.
  podiumWeb: { width: '100%', maxWidth: 680, alignSelf: 'center' },
  // Names now sit straight on space, not on glass.
  // Web: a thin dark outline plus a soft shadow, so the text reads over the pale pillar tops (owner, Dec 6).
  lifted: web ? ({ textShadow: '0 0 1px #000, 0 0 2px #000, 0 1px 5px rgba(0,0,0,0.9)' } as object) : { textShadowColor: 'rgba(0,0,0,0.85)', textShadowRadius: 6, textShadowOffset: { width: 0, height: 1 } },
  step: { flex: 1, minWidth: 0, alignItems: 'center' },
  stepTop: { alignItems: 'center', gap: 4, paddingHorizontal: 2, paddingBottom: space.sm },
  // A metal frame: the gradient shows in the padding around the portrait.
  ring: { padding: 4 },
  pedestal: { alignSelf: 'stretch', borderTopLeftRadius: radius.sm, borderTopRightRadius: radius.sm, alignItems: 'center' },
  narrow: { alignSelf: 'center', width: '72%', maxWidth: 130 },
  pill: { backgroundColor: 'rgba(0,0,0,0.78)', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  blob: { position: 'absolute', top: -11, left: '27%', right: '27%', height: 22, borderRadius: 999, backgroundColor: 'rgba(0,0,0,0.5)', filter: 'blur(5px)' },
  pedestalText: { ...type.title, ...onMetalText, fontSize: 30 },
  pair: { flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' },
  // 150px basis: two cards side by side from ~330px, stacked on 320px phones.
  moverCell: { flexGrow: 1, flexBasis: 150, minWidth: 150 },
  mover: { padding: space.md, gap: space.sm, borderWidth: 2, borderRadius: radius.md },
  moverWho: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  list: { paddingVertical: space.xs, paddingHorizontal: space.md, borderRadius: radius.lg },
  race: { paddingHorizontal: space.md, paddingVertical: space.sm + 2 },
  sep: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.hairline },
  raceRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  raceNames: { flexDirection: 'row', gap: space.sm },
  tug: { flexDirection: 'row', height: 8, borderRadius: 4, overflow: 'hidden', marginVertical: 4, gap: 2 },
  tugLeft: { backgroundColor: color.text },
  tugRight: { backgroundColor: color.hairline },
  move: { flexDirection: 'row', alignItems: 'center', gap: 1, borderRadius: radius.pill, paddingLeft: 3, paddingRight: 7, paddingVertical: 1 },
});

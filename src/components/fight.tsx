// The Versus fight: two people hover in space, press Fight and it plays itself out round by round (rules and numbers:
// fightCard in lib/versus.ts). Each round its metric pops up with its levels, the fighters charge and the higher level
// lands a hit; leftover abilities end in one super attack. Every hit, health bar and the winner come from the card;
// the motion is presentation, never data. With reduced motion there is no animation, only the rounds in words.
import { useEffect, useRef, useState, useMemo } from 'react';
import Svg, { Path } from 'react-native-svg';
import { AccessibilityInfo, Animated, Easing, Platform, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { Body, Button, Caption, Heading, Icon, Portrait, Surface, icons } from '@/components/ui';
import { useMoney } from '@/lib/currency';
import { fightSummary, lastName, type FightCard, type FightKind, type FightMetricKey, type FightSide, type FightSuper, type FightRound } from '@/lib/versus';
import type { SimPerson } from '@/lib/simulate';
import { color, font, radius, space, type } from '@/theme';

const RING = { a: color.action, b: '#FFB86C' } as const;
const STAR = '#FFD60A';
// Text floats straight on space and the planet, so it carries a dark shadow.
const lift = { textShadowColor: 'rgba(0,0,0,0.85)', textShadowRadius: 8, textShadowOffset: { width: 0, height: 1 } };
const HOT = '#FFE9A8';

/** A few words on what each ability measures, shown as it pops up. */
const ABOUT: Record<FightMetricKey, string> = {
  companies: 'How many companies they run.',
  reach: 'Countries their companies sell in.',
  margin: 'Profit kept from each dollar of sales.',
  stake: 'Their single largest holding.',
  revenue: 'Their main company’s yearly sales.',
  profit: 'Their main company’s operating profit.',
  worth: 'Their recorded net worth.',
};

export type Step =
  | { kind: 'intro' }
  | { kind: 'round'; round: FightRound; n: number }
  | { kind: 'super'; sup: FightSuper }
  | { kind: 'final' };

export function stepsOf(card: FightCard): Step[] {
  return [{ kind: 'intro' }, ...card.rounds.map((round, i) => ({ kind: 'round' as const, round, n: i + 1 })), ...card.supers.map((sup) => ({ kind: 'super' as const, sup })), { kind: 'final' }];
}

/** Health (0 to 100) of each fighter after each step, as recorded on the card. */
function healthAfter(card: FightCard, steps: Step[]): { a: number; b: number }[] {
  return steps.map((s) => {
    if (s.kind === 'round') return { a: s.round.healthA, b: s.round.healthB };
    if (s.kind === 'super') return { a: s.sup.healthA, b: s.sup.healthB };
    if (s.kind === 'final') return { a: card.healthA, b: card.healthB };
    return { a: 100, b: 100 };
  });
}

function useReducedMotion() {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduce, () => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce);
    return () => sub.remove();
  }, []);
  return reduce;
}

const pct1 = (v: number) => `${(v * 100).toFixed(1)}%`;
const useValue = () => {
  const money = useMoney();
  return (v: number, kind: FightKind) => (kind === 'usd' ? money.format(v) : kind === 'pct' ? pct1(v) : String(v));
};

/** The fight for the two people. */
export function Fight({ a, b, card, top }: { a: SimPerson; b: SimPerson; card: FightCard; top: number }) {
  const reduce = useReducedMotion();
  const steps = useMemo(() => stepsOf(card), [card]);
  const hp = useMemo(() => healthAfter(card, steps), [card, steps]);
  return (
    <ScrollView style={styles.fill} contentContainerStyle={[styles.cards, { paddingTop: top + space.sm, paddingBottom: space.xl, overflow: 'hidden' }]}>
      {reduce ? (
        steps.map((s, i) => (
          <View key={i} style={styles.section}>
            <StepCard step={s} a={a} b={b} card={card} health={hp[i]} reduce />
          </View>
        ))
      ) : (
        <Arena a={a} b={b} card={card} steps={steps} hp={hp} />
      )}
    </ScrollView>
  );
}

const deg = (v: Animated.Value) => v.interpolate({ inputRange: [-1, 1], outputRange: ['-57.3deg', '57.3deg'] });

function Arena({ a, b, card, steps, hp }: { a: SimPerson; b: SimPerson; card: FightCard; steps: Step[]; hp: { a: number; b: number }[] }) {
  const { width: W, height: H } = useWindowDimensions();
  const native = Platform.OS !== 'web';
  const value = useValue();
  const AW = Math.min(W - 2 * space.md, 720);
  const AH = Math.max(360, Math.min(480, H * 0.62));
  const P = AW < 420 ? 68 : AW < 600 ? 104 : 132;
  const CW = Math.max(P + 40, 130);
  const spread = Math.min(AW * 0.27, 220);
  const touch = P / 2 + 6;
  const cy = AH * 0.6; // portrait centre line
  const A = lastName(a.name);
  const B = lastName(b.name);
  const loser: FightSide | null = card.winner === 'a' ? 'b' : card.winner === 'b' ? 'a' : null;

  const [phase, setPhase] = useState<'ready' | 'playing' | 'done'>('ready');
  const [k, setK] = useState(0); // the step playing
  const [shown, setShown] = useState(0); // the last step whose hit has landed
  const [v] = useState(() => {
    const n = (x: number) => new Animated.Value(x);
    return { xA: n(0), xB: n(0), sA: n(1), sB: n(1), rA: n(0), rB: n(0), yA: n(0), yB: n(0), fA: n(1), fB: n(1), hpA: n(1), hpB: n(1), lagA: n(1), lagB: n(1), auraA: n(0), auraB: n(0), burst: n(0), ring2: n(0), flash: n(0), shake: n(0), beam: n(0), pop: n(0), stars: n(0), hover: n(0), orbit: n(0), enter: n(0) };
  });
  const side = (s: FightSide) => (s === 'a' ? { x: v.xA, s: v.sA, r: v.rA, y: v.yA, f: v.fA, hp: v.hpA, aura: v.auraA, dir: -1 } : { x: v.xB, s: v.sB, r: v.rB, y: v.yB, f: v.fB, hp: v.hpB, aura: v.auraB, dir: 1 });
  const t = (val: Animated.Value, toValue: number, duration: number, easing = Easing.out(Easing.cubic)) => Animated.timing(val, { toValue, duration, easing, useNativeDriver: native });

  // Idle hover, the dazed stars' orbit and the walk-in run on their own.
  useEffect(() => {
    const loops = [
      Animated.loop(Animated.sequence([t(v.hover, 1, 1500, Easing.inOut(Easing.sin)), t(v.hover, 0, 1500, Easing.inOut(Easing.sin))])),
      Animated.loop(t(v.orbit, 1, 1600, Easing.linear)),
    ];
    loops.forEach((l) => l.start());
    t(v.enter, 1, 700).start();
    return () => loops.forEach((l) => l.stop());
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // A newer run (or leaving the screen) makes older callbacks stop.
  const token = useRef(0);
  useEffect(() => () => void token.current++, []);
  const run = (anim: Animated.CompositeAnimation, then: () => void) => {
    const mine = token.current;
    anim.start(({ finished }) => finished && mine === token.current && then());
  };

  const shake = (m: number) => Animated.sequence([m, -m, m * 0.7, -m * 0.5, m * 0.3, 0].map((x) => t(v.shake, x, 45, Easing.linear)));
  const burst = (ring2 = false) =>
    Animated.parallel([
      Animated.sequence([t(v.burst, 0, 0), t(v.burst, 1, 560, Easing.out(Easing.quad))]),
      ...(ring2 ? [Animated.sequence([t(v.ring2, 0, 0), Animated.delay(140), t(v.ring2, 1, 620, Easing.out(Easing.quad))])] : []),
    ]);
  const knock = (s: FightSide, power: number) => {
    const f = side(s);
    return Animated.parallel([
      t(f.x, f.dir * spread * 0.2 * power, 220),
      Animated.sequence([t(f.r, f.dir * 0.22 * power, 110), t(f.r, -f.dir * 0.08, 170), t(f.r, 0, 220)]),
    ]);
  };
  // The bar drops at once; the red damage behind it catches up a moment later, as in fighting games.
  const health = (k: number) =>
    Animated.parallel([t(v.hpA, hp[k].a / 100, 160), t(v.hpB, hp[k].b / 100, 160), Animated.sequence([Animated.delay(500), Animated.parallel([t(v.lagA, hp[k].a / 100, 500), t(v.lagB, hp[k].b / 100, 500)])])]);
  const home = (ms: number) => Animated.parallel([v.xA, v.xB, v.rA, v.rB].map((x) => t(x, 0, ms)).concat([t(v.sA, 1, ms), t(v.sB, 1, ms)]));

  /** One step as [build-up, impact and after]; the health numbers change between the two. */
  const stepAnim = (k: number): [Animated.CompositeAnimation, Animated.CompositeAnimation] => {
    const s = steps[k];
    if (s.kind === 'round') {
      const hit = s.round.hit;
      return [
        Animated.sequence([
          t(v.pop, 1, 320, Easing.out(Easing.back(1.6))),
          Animated.delay(900),
          Animated.parallel([t(v.xA, spread - touch, 240, Easing.in(Easing.quad)), t(v.xB, -(spread - touch), 240, Easing.in(Easing.quad))]),
        ]),
        Animated.sequence([
          Animated.parallel([burst(), shake(hit ? 7 : 3), health(k), ...(hit ? [knock(hit === 'a' ? 'b' : 'a', 1)] : [knock('a', 0.6), knock('b', 0.6)])]),
          Animated.delay(250),
          Animated.parallel([home(420), t(v.pop, 0, 300)]),
          Animated.delay(250),
        ]),
      ];
    }
    if (s.kind === 'super') {
      const by = side(s.sup.by);
      const other = s.sup.by === 'a' ? 'b' : 'a';
      return [
        Animated.sequence([
          t(v.pop, 1, 320, Easing.out(Easing.back(1.6))),
          Animated.parallel([t(by.aura, 1, 700), t(by.s, 1.22, 700, Easing.out(Easing.back(2)))]),
          shake(3),
          Animated.delay(400),
          t(by.x, -by.dir * 26, 160, Easing.in(Easing.quad)),
          t(v.beam, 1, 200, Easing.in(Easing.quad)),
        ]),
        Animated.sequence([
          Animated.parallel([
            Animated.sequence([t(v.flash, 1, 50, Easing.linear), t(v.flash, 0, 650)]),
            burst(true),
            shake(14),
            knock(other, 2),
            health(k),
          ]),
          Animated.parallel([t(v.beam, 0, 320), t(by.aura, 0, 600), home(520), t(v.pop, 0, 300)]),
          Animated.delay(300),
        ]),
      ];
    }
    // The finish: the loser drops back dazed, the winner grows; both step apart to leave room for Fight again.
    const out = loser ? side(loser) : null;
    const win = card.winner ? side(card.winner) : null;
    return [
      Animated.delay(150),
      Animated.parallel([
        t(v.pop, 1, 360, Easing.out(Easing.back(2))),
        ...[side('a'), side('b')].map((f) => t(f.x, f.dir * spread * 0.25, 500)),
        ...(out ? [t(out.y, 34, 600, Easing.bounce), t(out.r, out.dir * 0.35, 600), t(out.f, 0.7, 600), t(v.stars, 1, 300)] : []),
        ...(win ? [t(win.s, 1.15, 500, Easing.out(Easing.back(2))), t(win.aura, 0.6, 500)] : []),
      ]),
    ];
  };

  const play = (k: number) => {
    if (k >= steps.length) return setPhase('done');
    setK(k);
    const [pre, post] = stepAnim(k);
    run(pre, () => {
      setShown(k);
      run(post, () => play(k + 1));
    });
  };
  const start = () => {
    token.current++;
    for (const [key, x] of Object.entries(v)) if (!['hover', 'orbit', 'enter'].includes(key)) (x as Animated.Value).setValue(['sA', 'sB', 'fA', 'fB', 'hpA', 'hpB', 'lagA', 'lagB'].includes(key) ? 1 : 0);
    setShown(0);
    setK(0);
    setPhase('playing');
    play(1);
  };

  const step = steps[k];
  const isSuper = step.kind === 'super';
  // Where the hit lands: between them in a round, on the defender in a super attack.
  const impactX = AW / 2 + (isSuper ? (step.sup.by === 'a' ? spread : -spread) : 0);
  const final = phase === 'done' || step.kind === 'final';

  const popup = () => {
    if (step.kind === 'round') {
      const r = step.round;
      return (
        <>
          <Text style={styles.popTitle}>{r.label}</Text>
          <Text style={styles.popAbout}>{ABOUT[r.metric]}</Text>
          <View style={styles.popLevels}>
            <Text style={[styles.popLevel, { color: RING.a }]}>Lvl. {r.a.level}</Text>
            <Text style={styles.popVs}>vs</Text>
            <Text style={[styles.popLevel, { color: RING.b }]}>Lvl. {r.b.level}</Text>
          </View>
          <Text style={styles.popAbout}>{value(r.a.value, r.kind)} | {value(r.b.value, r.kind)}</Text>
        </>
      );
    }
    if (step.kind === 'super') {
      const s = step.sup;
      return (
        <>
          <Text style={[styles.popTitle, { color: STAR }]}>Super attack!</Text>
          <Text style={styles.popAbout}>{s.by === 'a' ? A : B}: {s.abilities.map((x) => x.label.toLowerCase()).join(', ')}.</Text>
          <Text style={[styles.popLevel, { color: RING[s.by] }]}>Lvl. {s.level}</Text>
        </>
      );
    }
    if (step.kind === 'final') {
      return (
        <>
          <Text style={[styles.popBig, { color: STAR }]}>{!card.winner ? 'Draw!' : card.knockout ? 'K.O.!' : 'On points!'}</Text>
          {card.winner && <Text style={styles.popTitle}>{card.winner === 'a' ? A : B} wins.</Text>}
        </>
      );
    }
    return null;
  };

  /** The landed step in one sentence, for the live caption and screen readers. */
  const say = () => {
    const s = steps[shown];
    if (phase === 'ready') return `${a.name} against ${b.name}: ${card.rounds.length} shared ${card.rounds.length === 1 ? 'ability' : 'abilities'}${card.supers.length ? ' and a super attack' : ''}. Press Fight.`;
    if (s.kind === 'round') {
      const r = s.round;
      return `Round ${s.n}, ${r.label.toLowerCase()}: ${r.hit ? `${r.hit === 'a' ? A : B} hits for ${Math.round(r.damage)}.` : 'equal levels, no damage.'}`;
    }
    if (s.kind === 'super') return `Super attack by ${s.sup.by === 'a' ? A : B} for ${Math.round(s.sup.damage)}.`;
    if (s.kind === 'final') return card.winner ? `${card.winner === 'a' ? A : B} wins.` : 'A draw.';
    return 'The fight starts.';
  };

  const fighter = (s: FightSide, person: SimPerson) => {
    const f = side(s);
    const bob = v.hover.interpolate({ inputRange: [0, 1], outputRange: s === 'a' ? [0, -9] : [-9, 0] });
    const out = final && card.knockout && loser === s;
    const won = phase === 'done' && card.winner === s;
    return (
      <Animated.View
        key={s}
        style={[
          styles.fighter,
          { width: CW, left: AW / 2 + f.dir * spread - CW / 2, top: cy - (P + 6) / 2 },
          {
            opacity: Animated.multiply(v.enter, f.f),
            transform: [
              { translateX: Animated.add(f.x, Animated.multiply(Animated.subtract(1, v.enter), f.dir * 60)) },
              { translateY: Animated.add(bob, f.y) },
              { rotate: deg(f.r) as unknown as string },
              { scale: f.s },
            ],
          },
        ]}>
        <View>
          <Animated.View
            style={[
              styles.aura,
              { width: P + 6, height: P + 6, borderRadius: (P + 6) / 2, backgroundColor: RING[s], boxShadow: `0 0 36px 18px ${RING[s]}`, opacity: f.aura, transform: [{ scale: f.aura.interpolate({ inputRange: [0, 1], outputRange: [1, 1.35] }) }] },
            ]}
          />
          <View style={[styles.ring, { borderColor: RING[s], width: P + 6, height: P + 6, borderRadius: (P + 6) / 2 }]}>
            <Portrait uri={person.portrait_url ?? null} name={person.name} size={P} />
            {/* The loser fades to black and white: a grey layer in saturation blend takes the colour out. */}
            {loser === s && (
              <Animated.View pointerEvents="none" style={[styles.mono, { width: P, height: P, borderRadius: P / 2, opacity: phase === 'done' ? 1 : v.stars }]} />
            )}
          </View>
          {loser === s && <Stars opacity={v.stars} orbit={v.orbit} size={P} />}
        </View>
        <View style={styles.tag}>
          {won && <Star size={13} />}
          <Text style={[styles.tagText, { color: won ? color.text : color.textSecondary }]}>{won ? 'Winner' : out ? 'Knocked out' : phase === 'done' && loser === s ? 'Loses on points' : ' '}</Text>
        </View>
      </Animated.View>
    );
  };

  /** A health bar across the top, anchored at the centre so damage eats in from the outer edge. */
  const bar = (s: FightSide, person: SimPerson) => {
    const origin = s === 'a' ? 'right center' : 'left center';
    const out = final && card.knockout && loser === s;
    return (
      <View style={styles.hudSide}>
        <View style={styles.hudTrack}>
          <Animated.View style={[styles.hudFill, { backgroundColor: color.loss, opacity: 0.55, transformOrigin: origin, transform: [{ scaleX: s === 'a' ? v.lagA : v.lagB }] }]} />
          <Animated.View style={[styles.hudFill, { backgroundColor: RING[s], transformOrigin: origin, transform: [{ scaleX: side(s).hp }] }]} />
        </View>
        <View style={[styles.hudRow, s === 'b' && { flexDirection: 'row-reverse' }]}>
          <Text style={styles.hudName} numberOfLines={1}>{person.name}</Text>
          <Text style={styles.hpNum}>{out ? 'Out' : Math.round(hp[shown][s])}</Text>
        </View>
      </View>
    );
  };

  const SP = 140; // impact box
  const sparks = Array.from({ length: 10 }, (_, i) => (i * Math.PI * 2) / 10 + (i % 2 ? 0.2 : 0));
  const power = isSuper ? 1.8 : step.kind === 'round' && !step.round.hit ? 0.55 : 1;
  const superBy = isSuper ? step.sup.by : 'a';
  return (
    <View style={{ width: AW, gap: space.md }}>
      <View style={styles.hud} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {bar('a', a)}
        <Text style={styles.hudVs}>VS</Text>
        {bar('b', b)}
      </View>
      <Animated.View style={{ width: AW, height: AH, transform: [{ translateX: v.shake }] }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
          {/* The super beam, from the attacker to the defender. */}
          <Animated.View
            pointerEvents="none"
            style={[
              styles.beam,
              { left: AW / 2 - spread, width: 2 * spread, top: cy - 9, boxShadow: `0 0 24px 8px ${RING[superBy]}`, borderColor: RING[superBy], transformOrigin: superBy === 'a' ? 'left center' : 'right center', opacity: v.beam, transform: [{ scaleX: v.beam }] },
            ]}
          />
          {fighter('a', a)}
          {fighter('b', b)}
          {/* The impact: a white-hot core, a shockwave ring (two for a super) and sparks flying out. */}
          <View pointerEvents="none" style={{ position: 'absolute', left: impactX - SP / 2, top: cy - SP / 2, width: SP, height: SP, alignItems: 'center', justifyContent: 'center' }}>
            {[v.burst, ...(isSuper ? [v.ring2] : [])].map((r, i) => (
              <Animated.View
                key={i}
                style={[styles.shock, { opacity: r.interpolate({ inputRange: [0, 0.08, 1], outputRange: [0, 1, 0] }), transform: [{ scale: r.interpolate({ inputRange: [0, 1], outputRange: [0.2, 2.4 * power] }) }] }]}
              />
            ))}
            {sparks.map((ang, i) => (
              <Animated.View
                key={i}
                style={[
                  styles.spark,
                  {
                    opacity: v.burst.interpolate({ inputRange: [0, 0.05, 0.7, 1], outputRange: [0, 1, 0.8, 0] }),
                    transform: [{ rotate: `${ang}rad` }, { translateX: v.burst.interpolate({ inputRange: [0, 1], outputRange: [8, (i % 2 ? 48 : 66) * power] }) }, { scaleX: v.burst.interpolate({ inputRange: [0, 0.3, 1], outputRange: [1.6, 1, 0.3] }) }],
                  },
                ]}
              />
            ))}
            <Animated.View
              style={[
                styles.core,
                { opacity: v.burst.interpolate({ inputRange: [0, 0.04, 0.45, 1], outputRange: [0, 1, 0.6, 0] }), transform: [{ scale: v.burst.interpolate({ inputRange: [0, 0.12, 1], outputRange: [0.3, 1.2 * power, 0.5] }) }] },
              ]}
            />
          </View>
          {/* The metric (or the result) pops up above them. */}
          <Animated.View
            pointerEvents="none"
            style={[styles.pop, { left: space.md, right: space.md, opacity: v.pop, transform: [{ scale: v.pop.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1] }) }] }]}>
            {popup()}
          </Animated.View>
          {phase !== 'playing' && (
            <View style={[styles.go, { top: cy - 26 }]}>
              <View>
                <Button label={phase === 'done' ? 'Fight again' : 'Fight'} icon={phase === 'done' ? icons.replay : icons.play} onPress={start} />
              </View>
            </View>
          )}
          {/* The white flash blooms out from the impact rather than filling a box. */}
          <Animated.View pointerEvents="none" style={[styles.flash, { left: impactX - AW, top: cy - AW, width: 2 * AW, height: 2 * AW, borderRadius: AW, opacity: v.flash }]} />
        </View>
      </Animated.View>
      <Text accessibilityLiveRegion="polite" style={styles.say}>{say()}</Text>
      {phase === 'ready' && (
        <Caption style={{ textAlign: 'center' }}>
          Each round pits one recorded ability against the other: the higher level (1 to 100, where the value ranks among everyone tracked) takes {Math.round(card.chunk)} health.
        </Caption>
      )}
      {phase === 'done' && (
        <>
          <StepCard step={steps[steps.length - 1]} a={a} b={b} card={card} health={hp[hp.length - 1]} reduce />
        </>
      )}
    </View>
  );
}

/** A solid five-point star (the icon font draws it as an outline on the web). */
function Star({ size, tint = STAR }: { size: number; tint?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M12 2.2l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z" fill={tint} stroke="#B8860B" strokeWidth={0.8} strokeLinejoin="round" />
    </Svg>
  );
}

// Fixed tilts, so the stars look scattered but stay the same every render.
const TILT = [-18, 14, -6, 24, -26];

/** Dazed stars circling above a head: bigger and brighter in front of it, smaller and dimmer behind. */
function Stars({ opacity, orbit, size }: { opacity: Animated.Value; orbit: Animated.Value; size: number }) {
  const R = size * 0.46;
  const S = Math.round(Math.max(16, size * 0.2));
  const SAMPLES = 16;
  const input = Array.from({ length: SAMPLES + 1 }, (_, j) => j / SAMPLES);
  const at = (i: number, f: (angle: number) => number) =>
    orbit.interpolate({ inputRange: input, outputRange: input.map((p) => f(2 * Math.PI * (p + i / TILT.length))) });
  return (
    <Animated.View pointerEvents="none" style={[styles.stars, { opacity, top: -S, width: size, height: S * 2 }]}>
      {TILT.map((tilt, i) => (
        <Animated.View
          key={i}
          style={{
            position: 'absolute',
            left: size / 2 - S / 2,
            top: S / 2,
            // Front of the orbit (sin > 0) is nearer: larger and fully lit.
            opacity: at(i, (t) => 0.55 + 0.45 * (Math.sin(t) + 1) / 2),
            transform: [
              { translateX: at(i, (t) => Math.cos(t) * R) },
              { translateY: at(i, (t) => Math.sin(t) * R * 0.28) },
              { scale: at(i, (t) => 0.65 + 0.6 * (Math.sin(t) + 1) / 2) },
              { rotate: `${tilt}deg` },
            ],
          }}>
          <Star size={S} />
        </Animated.View>
      ))}
    </Animated.View>
  );
}

function StepCard({ step, a, b, card, health, reduce }: { step: Step; a: SimPerson; b: SimPerson; card: FightCard; health: { a: number; b: number }; reduce: boolean }) {
  const value = useValue();
  const A = lastName(a.name);
  const B = lastName(b.name);
  const hp = `Health after: ${A} ${Math.round(health.a)}, ${B} ${Math.round(health.b)}.`;
  const bars = reduce ? <StaticBars a={A} b={B} health={health} /> : null;
  const side = (name: string, level: number, line: string, wins: boolean) => (
    <View style={[styles.col, wins && styles.colWin]}>
      <Text style={styles.colName} numberOfLines={1}>{name}</Text>
      <Text style={styles.level}>Lvl. {level}</Text>
      <Caption>{line}</Caption>
      <View style={styles.winRow}>
        {wins && <Icon name={icons.check} size={13} tint={color.gain} />}
        <Text style={[type.caption, { color: wins ? color.text : 'transparent' }]}>{wins ? 'Hits harder' : ' '}</Text>
      </View>
    </View>
  );

  if (step.kind === 'intro') {
    const label = `${a.name} against ${b.name}. ${card.rounds.length} shared abilities fought one to one${card.supers.length ? ', then a super attack' : ''}.`;
    return (
      <Surface style={styles.card}>
        <View accessible accessibilityLabel={label} style={{ gap: space.sm }}>
          <Heading level={2}>The fight.</Heading>
          <Body>{a.name} and {b.name} share {card.rounds.length} recorded {card.rounds.length === 1 ? 'ability' : 'abilities'}. Each round pits one against the other; the higher level takes {Math.round(card.chunk)} health from the other.</Body>
          <Caption>Level 1 to 100 is where a recorded value ranks among everyone tracked who has it. Both start on 100 health.</Caption>
          {reduce && (
            <View style={styles.faces}>
              <Face person={a} side="a" />
              <Face person={b} side="b" />
            </View>
          )}
          {!reduce && <Caption>Keep scrolling.</Caption>}
        </View>
      </Surface>
    );
  }
  if (step.kind === 'round') {
    const r = step.round;
    const summary = `Round ${step.n}, ${r.label}. ${A} level ${r.a.level}, ${value(r.a.value, r.kind)}. ${B} level ${r.b.level}, ${value(r.b.value, r.kind)}. ${
      r.hit ? `${r.hit === 'a' ? A : B} hits ${r.hit === 'a' ? B : A} for ${Math.round(r.damage)} health.` : 'Equal levels, no damage; both bounce.'
    } ${hp}`;
    return (
      <Surface style={styles.card}>
        <View accessible accessibilityLabel={summary} style={{ gap: space.sm }}>
          <Heading level={2}>{`Round ${step.n}: ${r.label.toLowerCase()}.`}</Heading>
          <View style={styles.cols}>
            {side(A, r.a.level, value(r.a.value, r.kind), r.hit === 'a')}
            {side(B, r.b.level, value(r.b.value, r.kind), r.hit === 'b')}
          </View>
          <Body>{r.hit ? `${r.hit === 'a' ? A : B} hits ${r.hit === 'a' ? B : A} for ${Math.round(r.damage)} health.` : 'Equal levels: no damage, both bounce.'}</Body>
          <Caption>{hp}</Caption>
          {bars}
        </View>
      </Surface>
    );
  }
  if (step.kind === 'super') {
    const s = step.sup;
    const [by, other] = s.by === 'a' ? [A, B] : [B, A];
    const summary = `Super attack by ${by}. Level ${s.level}, from ${s.abilities.map((x) => `${x.label} level ${x.level}`).join(', ')}. ${other} loses ${Math.round(s.damage)} health. ${hp}`;
    return (
      <Surface style={styles.card}>
        <View accessible accessibilityLabel={summary} style={{ gap: space.sm }}>
          <Heading level={2}>{`Super attack: ${by}.`}</Heading>
          <Body>{by} has {s.abilities.length} {s.abilities.length === 1 ? 'ability' : 'abilities'} that {other} has no record of. They join into one attack.</Body>
          <Text style={styles.level}>Lvl. {s.level}</Text>
          {s.abilities.map((x) => (
            <Caption key={x.key}>{x.label}: {value(x.value, x.kind)} | Lvl. {x.level}</Caption>
          ))}
          <Body>{`${other} loses ${Math.round(s.damage)} health.`}</Body>
          <Caption>{hp}</Caption>
          {bars}
        </View>
      </Surface>
    );
  }
  const winner = card.winner === 'a' ? a : card.winner === 'b' ? b : null;
  const headline = winner ? `${winner.name} wins.` : 'A draw.';
  const detail = fightSummary(card, A, B);
  return (
    <Surface style={styles.card}>
      <View accessible accessibilityLabel={`${headline} ${detail}`} style={{ gap: space.sm }}>
        <View style={styles.winRow}>
          {/* Heading level 2 carries a top margin; the star takes the same so both centre on the text. */}
          {winner && <View style={{ marginTop: space.md }}><Star size={22} /></View>}
          <Heading level={2}>{headline}</Heading>
        </View>
        <Body>{detail}</Body>
        <Caption>Only recorded values count. Abilities one of them has no record of can only land as a super attack.</Caption>
        {bars}
      </View>
    </Surface>
  );
}

function Face({ person, side }: { person: SimPerson; side: FightSide }) {
  return (
    <View style={styles.face}>
      <View style={{ borderWidth: 3, borderColor: RING[side], borderRadius: 40, padding: 2 }}>
        <Portrait uri={person.portrait_url ?? null} name={person.name} size={64} />
      </View>
      <Caption numberOfLines={1}>{lastName(person.name)}</Caption>
    </View>
  );
}

/** Reduced motion: the same health, standing still. */
function StaticBars({ a, b, health }: { a: string; b: string; health: { a: number; b: number } }) {
  return (
    <View style={{ gap: space.xs }}>
      {([[a, health.a], [b, health.b]] as const).map(([name, h]) => (
        <View key={name} style={styles.hpHead}>
          <Text style={[styles.hpName, { width: 76 }]} numberOfLines={1}>{name}</Text>
          <View style={[styles.hpTrack, { flex: 1 }]}>
            <View style={[styles.hpFill, { width: `${Math.max(0, Math.min(100, h))}%` }]} />
          </View>
          <Text style={[styles.hpNum, { width: 34, textAlign: 'right' }]}>{h <= 0 ? 'Out' : Math.round(h)}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  fighter: { position: 'absolute', alignItems: 'center', gap: 4 },
  aura: { position: 'absolute', left: 0, top: 0 },
  beam: { position: 'absolute', height: 18, borderRadius: 9, borderWidth: 3, backgroundColor: '#FFFFFF' },
  shock: { position: 'absolute', width: 56, height: 56, borderRadius: 28, borderWidth: 4, borderColor: HOT },
  spark: { position: 'absolute', width: 18, height: 4, borderRadius: 2, backgroundColor: HOT, boxShadow: `0 0 8px 2px ${STAR}` },
  core: { position: 'absolute', width: 40, height: 40, borderRadius: 20, backgroundColor: '#FFFFFF', boxShadow: `0 0 28px 14px ${HOT}` },
  pop: { position: 'absolute', top: space.md, alignItems: 'center', gap: 2 },
  popTitle: { ...type.headline, ...lift, color: color.text, textAlign: 'center' },
  popAbout: { ...type.caption, ...lift, color: color.textSecondary, textAlign: 'center' },
  popLevels: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm },
  popLevel: { ...type.title, ...lift, ...type.number },
  popVs: { ...type.caption, ...lift, color: color.textSecondary },
  popBig: { ...type.display, ...lift, textAlign: 'center' },
  flash: { position: 'absolute', backgroundColor: 'rgba(255,255,255,0.85)', boxShadow: '0 0 120px 90px rgba(255,255,255,0.85)' },
  go: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  say: { ...type.body, ...lift, color: color.text, textAlign: 'center' },
  hud: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm },
  hudSide: { flex: 1, minWidth: 0, gap: 4 },
  hudTrack: { height: 8, borderRadius: 4, borderWidth: 1, borderColor: color.hairline, backgroundColor: color.fill, overflow: 'hidden' },
  hudFill: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 },
  hudRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: space.sm, paddingHorizontal: 2 },
  hudName: { ...type.headline, ...lift, color: color.text, flexShrink: 1 },
  hudVs: { ...type.caption, ...lift, color: color.textSecondary, fontWeight: '600', letterSpacing: 1, lineHeight: 10 },
  hpHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  hpName: { ...type.caption, ...lift, color: color.text, fontFamily: font.semibold, flexShrink: 1 },
  hpNum: { ...type.caption, ...lift, ...type.number, color: color.text },
  hpTrack: { height: 12, borderRadius: 6, borderWidth: 1.5, borderColor: color.text, backgroundColor: color.fill, overflow: 'hidden' },
  hpFill: { height: '100%', backgroundColor: color.gain, transformOrigin: 'left center' },
  ring: { borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
  mono: { position: 'absolute', backgroundColor: '#808080', mixBlendMode: 'saturation' },
  stars: { position: 'absolute', left: 0 },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 3, height: 18 },
  tagText: { ...type.caption, ...lift, fontFamily: font.semibold },
  cards: { alignItems: 'center', paddingHorizontal: space.md },
  section: { width: '100%', maxWidth: 560, alignItems: 'stretch', marginBottom: space.md },
  card: { padding: space.md },
  cols: { flexDirection: 'row', gap: space.sm },
  col: { flex: 1, minWidth: 0, gap: 2, padding: space.sm, borderRadius: radius.sm, borderWidth: 2, borderColor: color.hairline },
  colWin: { borderColor: color.gain },
  colName: { ...type.caption, color: color.textSecondary, fontFamily: font.semibold },
  level: { ...type.title, color: color.text },
  winRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  faces: { flexDirection: 'row', justifyContent: 'space-around', paddingTop: space.sm },
  face: { alignItems: 'center', gap: space.xs },
});

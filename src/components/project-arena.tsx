// Projects page game layer (owner, Nov 2, 2026): a top-3 podium, headlines that name a project, and the recorded wealth
// moves of the people building them. Everything comes from recorded rows via lib/projects.ts; a wealth move is the
// owner's recorded change, never attributed to a project.
import { Link } from '@/lib/nav';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { leanBack, Pill, LIFT, metal, ON_METAL, Rise } from '@/components/arena';
import { Glass } from '@/components/glass';
import { NewsList } from '@/components/news';
import { Caption, Change, Heading, Portrait } from '@/components/ui';
import type { Person } from '@/lib/data';
import { formatDate } from '@/lib/format';
import { builderMoves, podiumProjects, projectHeadlines } from '@/lib/projects';
import { scene } from '@/lib/scene';
import type { PersonNews, Project } from '@/lib/types';
import { color, radius, space, type } from '@/theme';

const short = (name: string) => name.replace(/ & family$/, '');
const web = Platform.OS === 'web';

function Step({ project, owner, place, height, i, shift }: { project: Project; owner: Person; place: number; height: number; i: number; shift: number }) {
  const size = place === 1 ? 64 : 50;
  return (
    <Link href={`/person/${owner.slug}`} asChild>
      <Pressable accessibilityRole="link" accessibilityLabel={`Number ${place}, ${project.title}, by ${owner.name}, opens profile`} style={styles.step}>
        <Rise i={i + 3} from={12} style={[styles.stepTop, leanBack(shift)]}>
          <View style={[styles.ring, metal(place), { borderRadius: (size + 8) / 2 }]}>
            <Portrait uri={owner.portrait_url} name={owner.name} size={size} />
          </View>
          <Text style={[type.headline, styles.center, styles.lifted, { color: color.text, fontSize: place === 1 ? 17 : 15 }]} numberOfLines={3}>
            {project.title}
          </Text>
          <Pill>
            <Caption style={styles.center} numberOfLines={2}>
              {short(owner.name)}
            </Caption>
          </Pill>
        </Rise>
        {/* Web: the planet scene draws this step as a 3D pillar (slots 3–5, after the Rankings podium). */}
        <Rise i={i} from={height} style={[styles.pedestal, web ? styles.narrow : metal(place), { height }]}>
          {web && <View ref={(el) => void (scene.podium[2 + place] = el as unknown as HTMLElement | null)} onLayout={() => scene.invalidate?.()} style={StyleSheet.absoluteFill} pointerEvents="none" />}
          {!web && <Text style={[styles.pedestalText]}>{place}</Text>}
        </Rise>
      </Pressable>
    </Link>
  );
}

/** Each builder's latest project, top three by the builder's rank: #2, #1 (tallest), #3. Needs three builders. */
export function ProjectPodium({ projects, byId }: { projects: Project[]; byId: Map<string, Person> }) {
  const top = podiumProjects(projects, byId);
  // Distance between column centres, for the shared vanishing point of the tilted name blocks.
  const [col, setCol] = useState(0);
  if (top.length < 3) return null;
  // Web: the steps float over the planet like the Rankings podium, so no glass card hides the 3D pillars.
  const Card = web ? View : Glass;
  return (
    <View style={styles.section}>
      <View style={styles.headRow}>
        <Heading level={2}>Top projects.</Heading>
        <Caption>by their builder’s rank</Caption>
      </View>
      <Card style={web ? null : styles.podiumCard}>
        <View ref={(el) => void (scene.podiumBox[1] = el as unknown as HTMLElement | null)} style={styles.podium} accessibilityRole="list" accessibilityLabel="Top three projects" onLayout={(e) => setCol((e.nativeEvent.layout.width + space.sm) / 3)}>
          <Step {...top[1]} place={2} height={64 + LIFT} i={1} shift={col} />
          <Step {...top[0]} place={1} height={92 + LIFT} i={0} shift={0} />
          <Step {...top[2]} place={3} height={48 + LIFT} i={2} shift={-col} />
        </View>
      </Card>
    </View>
  );
}

/** Cached headlines about a builder whose title names one of their projects. */
export function ProjectNews({ news, projects, byId }: { news: PersonNews[]; projects: Project[]; byId: Map<string, Person> }) {
  const items = projectHeadlines(news, projects).slice(0, 5).map((x) => x.item);
  if (!items.length) return null;
  return (
    <View style={styles.section}>
      <Heading level={2}>Project news.</Heading>
      <NewsList items={items} personOf={(id) => (id ? byId.get(id) : undefined)} />
    </View>
  );
}

/** The builders' recorded wealth changes since their previous values. Shown beside projects, not caused by them. */
export function BuilderMoves({ projects, byId }: { projects: Project[]; byId: Map<string, Person> }) {
  const moves = builderMoves(projects, byId);
  if (!moves.length) return null;
  return (
    <View style={styles.section}>
      <Heading level={2}>Builders’ wealth moves.</Heading>
      <Caption>Recorded change in each builder’s net worth since their previous value. Not attributed to any project.</Caption>
      <Glass style={styles.list}>
        {moves.map(({ owner, delta, base }, i) => (
          <Rise key={owner.id} i={i}>
            <Link href={`/person/${owner.slug}`} asChild>
              <Pressable accessibilityRole="link" style={i > 0 ? styles.rowSep : styles.row}>
                <Portrait uri={owner.portrait_url} name={owner.name} size={34} />
                <View style={styles.flex}>
                  <Text style={[type.headline, { color: color.text }]} numberOfLines={1}>
                    {short(owner.name)}
                  </Text>
                  {owner.prev_as_of && <Caption>since {formatDate(owner.prev_as_of)}</Caption>}
                </View>
                <Change delta={delta} base={base} size={14} compact />
              </Pressable>
            </Link>
          </Rise>
        ))}
      </Glass>
    </View>
  );
}

// Link asChild needs a flat style on its child (kept flat from the expo-router days; harmless).
const row = { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.md, paddingVertical: space.sm + 2, minHeight: 44 } as const;

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  center: { textAlign: 'center' },
  section: { gap: space.sm },
  headRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: space.sm },
  podiumCard: { paddingTop: space.lg, paddingHorizontal: space.sm, paddingBottom: 0, overflow: 'hidden', borderRadius: radius.lg },
  podium: { flexDirection: 'row', alignItems: 'flex-end', gap: space.sm },
  step: { flex: 1, minWidth: 0, alignItems: 'center' },
  stepTop: { alignItems: 'center', gap: 4, paddingHorizontal: 2, paddingBottom: space.sm },
  // A metal frame: the gradient shows in the padding around the portrait.
  ring: { padding: 4 },
  // Names sit straight on space on web, not on glass.
  lifted: web ? ({ textShadow: '0 0 1px #000, 0 0 2px #000, 0 1px 5px rgba(0,0,0,0.9)' } as object) : { textShadowColor: 'rgba(0,0,0,0.85)', textShadowRadius: 6, textShadowOffset: { width: 0, height: 1 } },
  narrow: { alignSelf: 'center', width: '72%', maxWidth: 130 },
  pedestal: { alignSelf: 'stretch', borderTopLeftRadius: radius.sm, borderTopRightRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  pedestalText: { ...type.title, color: ON_METAL, fontSize: 26, lineHeight: 30, textShadowColor: 'rgba(255,255,255,0.35)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 1 },
  list: { paddingVertical: space.xs, borderRadius: radius.lg },
  row,
  rowSep: { ...row, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.hairline },

});

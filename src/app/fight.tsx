import { useLocalSearchParams } from 'expo-router';
import { HeaderHeightContext } from 'expo-router/react-navigation';
import { useContext, useMemo } from 'react';
import { View } from 'react-native';

import { Fight } from '@/components/fight';
import { Screen, StateView } from '@/components/ui';
import { useSimData } from '@/lib/scenarios';
import { toSimEmpires } from '@/lib/sim-inputs';
import { fightCard } from '@/lib/versus';
import { useWorld } from '@/lib/world';
import { space } from '@/theme';

/** The Versus fight for two people: /fight?a=slug&b=slug (opened by Fight! in World, What if, Versus). */
export default function FightScreen() {
  const { a, b } = useLocalSearchParams<{ a?: string; b?: string }>();
  const world = useWorld();
  const sim = useSimData();
  const header = useContext(HeaderHeightContext) ?? 0;
  const empires = useMemo(() => toSimEmpires(world.data ?? [], sim.data), [world.data, sim.data]);
  const ea = empires.find((e) => e.person.slug === a);
  const eb = empires.find((e) => e.person.slug === b);
  const card = useMemo(() => (ea && eb ? fightCard(ea, eb, empires) : null), [ea, eb, empires]);

  if (world.isPending) return <Screen><StateView loading /></Screen>;
  // A failed background refetch keeps the fight on screen; only a first load without data shows the error.
  if (world.error && !world.data) return <Screen><StateView error={world.error} onRetry={() => void world.refetch()} /></Screen>;
  if (!ea || !eb || !card || ea === eb) {
    return <Screen><StateView empty={{ title: 'Pick two people.', body: 'Choose two different people in World, What if, Versus, then press Fight.' }} /></Screen>;
  }
  return (
    <View style={{ flex: 1 }}>
      <Fight a={ea.person} b={eb.person} card={card} top={header + space.sm} />
    </View>
  );
}

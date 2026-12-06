import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';

import Rankings from '@/app/(tabs)/index';
import Projects from '@/app/(tabs)/projects';
import Watchlist from '@/app/(tabs)/watchlist';
import World from '@/app/(tabs)/world';
import { Icon, icons, type IconName } from '@/components/ui';
import { color, font } from '@/theme';

/** Desktop top bar is web-only; native has no equivalent. */
export const TopNav = (): null => null;

const Tab = createBottomTabNavigator();
const icon = (name: IconName) => ({ color: tint }: { color: string }) => <Icon name={name} size={24} tint={tint} />;

// shortcut: a JavaScript tab bar tinted over the planet, not the system one (Liquid Glass / Material); revisit with the
// native builds of stage d.
export default function AppTabs() {
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: 'transparent' },
        tabBarActiveTintColor: color.action,
        tabBarInactiveTintColor: color.textSecondary,
        tabBarLabelStyle: { fontFamily: font.medium },
        tabBarStyle: { backgroundColor: 'rgba(4,6,11,0.86)', borderTopColor: color.hairline },
      }}>
      <Tab.Screen name="index" component={Rankings} options={{ title: 'Rankings', tabBarIcon: icon(icons.rankings) }} />
      <Tab.Screen name="world" component={World} options={{ title: 'World', tabBarIcon: icon(icons.world) }} />
      <Tab.Screen name="projects" component={Projects} options={{ title: 'Projects', tabBarIcon: icon(icons.projects) }} />
      <Tab.Screen name="watchlist" component={Watchlist} options={{ title: 'Watchlist', tabBarIcon: icon(icons.starFill) }} />
    </Tab.Navigator>
  );
}

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Glass } from '@/components/glass';
import { Body, Button, Caption, Heading, Surface } from '@/components/ui';
import { FREE_MESSAGES } from '@/lib/chat';
import { engine, onDevice } from '@/lib/on-device';
import { color, font, space, type } from '@/theme';

export const useEngine = () => useSyncExternalStore(engine.subscribe, engine.get, engine.get);

/** Offered after sign-up: download the chat engine once, so chat carries on after the free messages. Web only. */
export function ChatEngineCard() {
  const { status, pct } = useEngine();
  if (!onDevice.supported) return null;
  return (
    <Surface style={styles.card}>
      <Heading level={2}>Chat engine.</Heading>
      {status === 'ready' ? (
        <Body secondary>Ready on this device. You can keep chatting after your {FREE_MESSAGES} free messages.</Body>
      ) : (
        <>
          <Body secondary>
            Download it once to keep chatting after your {FREE_MESSAGES} free messages. Your messages to it never leave this device. It’s about {onDevice.fullMb} MB, so Wi-Fi is best. You can keep using the app while it downloads.
          </Body>
          {status === 'downloading' ? (
            <Caption>Downloading, {pct}%.</Caption>
          ) : (
            <Button label={status === 'failed' ? 'Try the download again' : 'Download chat engine'} onPress={() => void engine.prepare()} />
          )}
          {status === 'failed' && <Text accessibilityRole="alert" style={[type.body, { color: color.loss }]}>The download stopped. Check your connection and try again.</Text>}
        </>
      )}
    </Surface>
  );
}

/** Floats over every screen while the engine downloads, then says once that it's ready. */
export function ChatEngineStatus() {
  const { status, pct } = useEngine();
  const [done, setDone] = useState(false);
  const was = useRef(status);
  useEffect(() => {
    if (was.current === 'downloading' && status === 'ready') {
      setDone(true);
      const t = setTimeout(() => setDone(false), 8000);
      return () => clearTimeout(t);
    }
    was.current = status;
  }, [status]);
  if (status !== 'downloading' && !done) return null;
  return (
    <View pointerEvents="box-none" style={styles.wrap}>
      <Glass style={styles.toast}>
        <View accessibilityLiveRegion="polite" aria-live="polite" style={{ flex: 1, gap: space.xs }}>
          {done ? (
            <Text style={styles.title}>Chat engine ready. You can keep chatting after your free messages.</Text>
          ) : (
            <>
              <Text style={styles.title}>Getting the chat engine ready, {pct}%</Text>
              <View style={styles.track} accessibilityRole="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
                <View style={[styles.fill, { width: `${pct}%` }]} />
              </View>
            </>
          )}
        </View>
        {done && (
          <Pressable accessibilityRole="button" accessibilityLabel="Close" hitSlop={10} onPress={() => setDone(false)} style={styles.close}>
            <Text style={[styles.title, { color: color.action }]}>OK</Text>
          </Pressable>
        )}
      </Glass>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: space.lg, gap: space.md },
  wrap: { position: 'absolute', left: space.md, right: space.md, bottom: 96, alignItems: 'center' },
  toast: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, width: '100%', maxWidth: 420 },
  title: { fontFamily: font.semibold, fontSize: 15, color: color.text },
  track: { height: 6, borderRadius: 3, backgroundColor: color.fill, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3, backgroundColor: color.action },
  close: { minHeight: 44, minWidth: 44, alignItems: 'center', justifyContent: 'center' },
});

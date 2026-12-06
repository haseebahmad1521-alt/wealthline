// Web fonts: the same files and family names as native, registered through the FontFace API.
import { useEffect, useState } from 'react';
import inter400 from '@expo-google-fonts/inter/400Regular/Inter_400Regular.ttf?url';
import inter500 from '@expo-google-fonts/inter/500Medium/Inter_500Medium.ttf?url';
import inter600 from '@expo-google-fonts/inter/600SemiBold/Inter_600SemiBold.ttf?url';
import inter700 from '@expo-google-fonts/inter/700Bold/Inter_700Bold.ttf?url';
import symbols from '@expo-google-fonts/material-symbols/400Regular/MaterialSymbols_400Regular.ttf?url';

const files = {
  Inter_400Regular: inter400,
  Inter_500Medium: inter500,
  Inter_600SemiBold: inter600,
  Inter_700Bold: inter700,
  MaterialSymbols_400Regular: symbols,
};

const loading = Promise.allSettled(
  Object.entries(files).map(([family, url]) => new FontFace(family, `url(${url})`).load().then((f) => document.fonts.add(f))),
);

/** True once the fonts are in, or failed: a font failure falls back to the system face rather than blocking the app. */
export function useAppFonts() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    void loading.then(() => setReady(true));
  }, []);
  return ready;
}

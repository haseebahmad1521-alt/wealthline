// Native: MMKV gives a persistent, synchronous localStorage-shaped store for the auth session and small settings.
import { createMMKV } from 'react-native-mmkv';

const mmkv = createMMKV({ id: 'session' });

export const sessionStorage = {
  getItem: (key: string): string | null => mmkv.getString(key) ?? null,
  setItem: (key: string, value: string): void => mmkv.set(key, value),
  removeItem: (key: string): void => void mmkv.remove(key),
};

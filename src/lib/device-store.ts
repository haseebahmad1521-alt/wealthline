import * as Keychain from 'react-native-keychain';

// Native: the keychain / keystore, one entry per key.
export async function getItem(key: string): Promise<string | null> {
  try {
    const found = await Keychain.getGenericPassword({ service: key });
    return found ? found.password : null;
  } catch {
    return null;
  }
}

export async function setItem(key: string, value: string): Promise<void> {
  await Keychain.setGenericPassword(key, value, { service: key });
}

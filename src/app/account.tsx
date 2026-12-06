import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { confirm as ask } from '@/components/admin/crud';
import { ChatEngineCard } from '@/components/chat-engine';
import { InstallCard } from '@/components/install-card';
import { Body, Button, Caption, Heading, Icon, Screen, Surface, icons, minTouch } from '@/components/ui';
import {
  activate,
  confirm,
  deleteAccount,
  enabledProviders,
  resetPassword,
  passwordRules,
  resumeOAuth,
  setFirstName,
  signInWithProvider,
  signOut,
  verifyDevice,
  type Provider,
} from '@/lib/auth';
import { useCurrencyChoice } from '@/lib/currency';
import { useAuth } from '@/lib/data';
import { color, font, radius, space, type } from '@/theme';

type Step = 'form' | 'code' | 'inbox';

function Field(props: {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  secure?: boolean;
  onSubmit?: () => void;
  last?: boolean;
  extra?: object;
  trailing?: { label: string; a11y: string; onPress: () => void };
}) {
  return (
    <View style={styles.field}>
      <Text style={[type.caption, { color: color.text }]}>{props.label}</Text>
      <View style={styles.inputRow}>
        <TextInput
          accessibilityLabel={props.label}
          value={props.value}
          onChangeText={props.onChangeText}
          secureTextEntry={props.secure}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType={props.last ? 'go' : 'next'}
          onSubmitEditing={props.onSubmit}
          style={styles.input}
          {...props.extra}
        />
        {props.trailing && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={props.trailing.a11y}
            onPress={props.trailing.onPress}
            style={styles.trailing}>
            <Text style={[type.headline, { color: color.action }]}>{props.trailing.label}</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const COMMON = ['USD', 'EUR', 'GBP', 'NOK', 'SEK', 'JPY', 'CHF', 'CAD', 'AUD'];

function CurrencyPicker() {
  const { choice, setChoice, names, rates } = useCurrencyChoice();
  const available = (c: string) => c === 'USD' || !rates || c in rates.rates;
  const [all, setAll] = useState(false);
  const rest = Object.keys(names ?? {}).filter((c) => !COMMON.includes(c)).sort();
  // Common currencies (plus the current choice) by default; the full list on request.
  const shown = all ? [...COMMON, ...rest] : [...COMMON, ...(COMMON.includes(choice) ? [] : [choice])];
  const codes = shown.filter(available);
  return (
    <Surface style={styles.card}>
      <Heading level={2}>Display currency.</Heading>
      <Caption>Values are sourced in US dollars. Conversions use the European Central Bank's daily reference rate.</Caption>
      <View accessibilityRole="radiogroup" accessibilityLabel="Display currency">
        {codes.map((c) => (
          <Pressable
            key={c}
            accessibilityRole="radio"
            accessibilityState={{ checked: choice === c, selected: choice === c }}
            accessibilityLabel={names?.[c] ? `${names[c]}, ${c}` : c}
            onPress={() => setChoice(c)}
            style={styles.currency}>
            <Text style={[type.headline, { color: color.text, width: 52 }]}>{c}</Text>
            <Text style={[type.body, { color: color.textSecondary, flex: 1 }]} numberOfLines={1}>{names?.[c] ?? ''}</Text>
            {choice === c && <Icon name={icons.check} size={16} tint={color.action} />}
          </Pressable>
        ))}
      </View>
      {rest.length > 0 && (
        <Pressable accessibilityRole="button" onPress={() => setAll(!all)} style={styles.currency}>
          <Text style={[type.headline, { color: color.action }]}>{all ? 'Show fewer' : 'Show all currencies'}</Text>
        </Pressable>
      )}
    </Surface>
  );
}

// The name chat greetings use ("Hi, Kim!"); without one they fall back to the start of the email.
function NameCard({ saved }: { saved: string }) {
  const [name, setName] = useState(saved);
  const [state, setState] = useState<'idle' | 'busy' | 'saved' | 'error'>('idle');
  useEffect(() => setName(saved), [saved]);
  const dirty = name.trim() !== saved;
  const save = async () => {
    setState('busy');
    try {
      await setFirstName(name);
      setState('saved');
    } catch {
      setState('error');
    }
  };
  return (
    <Surface style={styles.card}>
      <Heading level={2}>Your name.</Heading>
      <Caption>Used when someone greets you in chat.</Caption>
      <Field
        label="First name"
        value={name}
        onChangeText={(v) => {
          setName(v);
          setState('idle');
        }}
        onSubmit={() => dirty && void save()}
        last
        extra={{ autoCapitalize: 'words', autoComplete: 'given-name', textContentType: 'givenName', maxLength: 40 }}
      />
      <View accessibilityLiveRegion="polite">
        {state === 'saved' && <Caption>Saved.</Caption>}
        {state === 'error' && <Text accessibilityRole="alert" style={[type.body, { color: color.loss }]}>Couldn’t save. Try again.</Text>}
      </View>
      <Button label="Save name" variant="secondary" onPress={() => void save()} disabled={!dirty} loading={state === 'busy'} />
    </Surface>
  );
}

// Back from Google / Apple on a new device: the code step's email, kept across the route replace that strips the
// token fragment (the replace remounts this screen).
let resumedEmail: string | null = null;

export default function Account() {
  const { session, isAdmin } = useAuth();
  const router = useRouter();
  const { activated } = useLocalSearchParams<{ activated?: string }>();
  const [step, setStep] = useState<Step>(resumedEmail ? 'code' : 'form');
  const [email, setEmail] = useState(resumedEmail ?? '');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [providers, setProviders] = useState<Provider[]>([]);
  // Set when the code step came from Google / Apple: Resend then goes back through that provider.
  const [via, setVia] = useState<Provider | null>(null);

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong. Try again.');
    } finally {
      setBusy(false);
    }
  }

  // Opened from an email link: sign in with that session (activation or this device's sign-in, see the activate function),
  // then re-route without the URL fragment; the router would otherwise keep restoring the tokens into the address.
  useEffect(() => {
    void activate().then(
      (r) => r && router.replace({ pathname: '/account', params: r === 'activated' ? { activated: 'welcome' } : {} }),
      () => router.replace({ pathname: '/account', params: { activated: 'failed' } }),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    void enabledProviders().then(setProviders);
    // Back from Google / Apple (web): a trusted device is signed in; any other gets the emailed code.
    void run(async () => {
      const r = await resumeOAuth();
      if (!r) return;
      if (r.status === 'mfa') {
        resumedEmail = r.email;
        setEmail(r.email);
        setStep('code');
      }
      router.replace('/account'); // the router would otherwise keep restoring ?oauth=1 and the token fragment
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const withProvider = (p: Provider) =>
    run(async () => {
      const r = await signInWithProvider(p);
      if (r.status === 'mfa') {
        setVia(p);
        setEmail(r.email);
        setStep('code');
      }
    });
  const welcome = activated === 'welcome';

  const rules = passwordRules(password);
  const cleanEmail = email.trim();
  const emailOk = /^[^\s@]+@[^\s@]+$/.test(cleanEmail);

  const submit = () =>
    run(async () => {
      if (!emailOk) throw new Error('Enter a valid email address.');
      if (!password) throw new Error('Enter a password.');
      const r = await confirm(cleanEmail, password);
      if (r === 'mfa') setStep('code');
      if (r === 'check-email') setStep('inbox');
    });

  const resend = () =>
    run(async () => {
      if (via) {
        await signInWithProvider(via);
        return;
      }
      await confirm(cleanEmail, password);
      setNotice('We sent a new email.');
    });

  const confirmCode = () =>
    run(async () => {
      if (!/^\d{6}$/.test(code)) throw new Error('Enter the 6-digit code.');
      await verifyDevice(cleanEmail, code);
    });

  const forgot = () =>
    run(async () => {
      if (!emailOk) throw new Error('Enter your email above first.');
      await resetPassword(cleanEmail);
      setNotice('If an account exists for that email, a reset link is on its way.');
    });

  const messages = (
    <View accessibilityLiveRegion="polite" style={{ gap: space.sm }}>
      {error && <Text accessibilityRole="alert" style={[type.body, { color: color.loss }]}>{error}</Text>}
      {notice && <Text style={[type.body, { color: color.text }]}>{notice}</Text>}
    </View>
  );

  let content;
  if (session) {
    content = (
      <>
        <Surface style={styles.card}>
          <Heading level={2}>{welcome ? 'Account activated.' : 'Signed in.'}</Heading>
          {welcome && <Body>Your email is confirmed and you’re signed in on this device.</Body>}
          <Body>{session.user.email}</Body>
          <Caption>Signed in on this device</Caption>
          {isAdmin && <Button label="Open admin" variant="secondary" onPress={() => router.push('/admin')} />}
          <Button label="Sign out" variant="secondary" onPress={() => void signOut()} />
        </Surface>
        <ChatEngineCard />
        <NameCard saved={typeof session.user.user_metadata?.first_name === 'string' ? session.user.user_metadata.first_name : ''} />
        <InstallCard />
        <Surface style={styles.card}>
          <Heading level={2}>Delete account.</Heading>
          <Body>This removes your account, watchlist, saved views, chats and everything else tied to it, right away. It can’t be undone.</Body>
          <Button
            label="Delete my account"
            variant="secondary"
            disabled={busy}
            loading={busy}
            onPress={() =>
              void ask('Delete your account?', 'Your account and everything tied to it are removed for good.').then((yes) => {
                if (yes)
                  void run(async () => {
                    await deleteAccount(session.user.email ?? '');
                    setNotice('Your account and everything tied to it are deleted.');
                  });
              })
            }
          />
          {error && <Text accessibilityRole="alert" style={[type.body, { color: color.loss }]}>{error}</Text>}
        </Surface>
      </>
    );
  } else if (step === 'inbox') {
    content = (
      <Surface style={styles.card}>
        <Heading level={2}>Check your inbox.</Heading>
        <Body secondary>
          If {cleanEmail} is new to Wealthline, we sent it a link to activate your account. Open it, then come back
          here.
        </Body>
        <Body secondary>Already have an account? Then the password didn’t match. Try again or reset it.</Body>
        {messages}
        <Button
          label="Try again"
          onPress={() => {
            setStep('form');
            setPassword('');
          }}
        />
        <Button label="Forgot password?" variant="secondary" onPress={() => void forgot()} disabled={busy} />
      </Surface>
    );
  } else if (step === 'code') {
    content = (
      <Surface style={styles.card}>
        <Heading level={2}>Check your email.</Heading>
        <Body secondary>
          This is a new device, so we emailed {cleanEmail}. Open the sign-in link on this device, or enter the 6-digit
          code if the email shows one.
        </Body>
        <Field
          label="6-digit code"
          value={code}
          onChangeText={(v) => setCode(v.replace(/\D/g, '').slice(0, 6))}
          onSubmit={() => void confirmCode()}
          last
          extra={{ textContentType: 'oneTimeCode', autoComplete: 'one-time-code', keyboardType: 'number-pad', maxLength: 6 }}
        />
        {messages}
        <Button label="Verify" onPress={() => void confirmCode()} loading={busy} />
        <Button label="Resend email" variant="secondary" onPress={() => void resend()} disabled={busy} />
        <Button label="Use a different account" variant="secondary" onPress={() => { resumedEmail = null; setStep('form'); setCode(''); setError(null); setVia(null); }} />
      </Surface>
    );
  } else {
    content = (
      <Surface style={styles.card}>
        <Heading level={2}>Sign in or create an account.</Heading>
        {providers.map((p) => (
          <Button
            key={p}
            label={p === 'apple' ? 'Continue with Apple' : 'Continue with Google'}
            variant="secondary"
            onPress={() => void withProvider(p)}
            disabled={busy}
          />
        ))}
        {providers.length > 0 && <Caption>On a new device we also email you a code, whichever way you sign in.</Caption>}
        <Body secondary>Enter your email and a password. New here? Confirm creates your account.</Body>
        {activated === '1' && <Body>Email confirmed. Sign in to continue.</Body>}
        {activated === 'failed' && (
          <Text accessibilityRole="alert" style={[type.body, { color: color.loss }]}>
            That link was already used, has expired, or was opened on another device. Sign in to continue.
          </Text>
        )}
        <Field
          label="Email"
          value={email}
          onChangeText={setEmail}
          extra={{ textContentType: 'emailAddress', autoComplete: 'email', keyboardType: 'email-address' }}
        />
        <Field
          label="Password"
          value={password}
          onChangeText={setPassword}
          secure={!show}
          last
          onSubmit={() => void submit()}
          extra={{
            textContentType: 'password',
            autoComplete: 'current-password',
          }}
          trailing={{ label: show ? 'Hide' : 'Show', a11y: show ? 'Hide password' : 'Show password', onPress: () => setShow(!show) }}
        />
        {password.length > 0 && (
          <View style={{ gap: 2 }} accessibilityLabel="Password requirements for a new account">
            <Caption>For a new account, the password needs:</Caption>
            {rules.map((r) => (
              <Caption key={r.label} style={{ color: r.met ? color.gain : color.textSecondary }}>
                {r.met ? 'Met' : 'Needed'}: {r.label}
              </Caption>
            ))}
          </View>
        )}
        {messages}
        <Button label="Confirm" onPress={() => void submit()} loading={busy} />
        <Button label="Forgot password?" variant="secondary" onPress={() => void forgot()} disabled={busy} />
      </Surface>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen>
        <View>
          <Heading>Account.</Heading>
          <Body secondary>Sign in to keep a private watchlist.</Body>
        </View>
        {content}
        <CurrencyPicker />
      </Screen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  card: { padding: space.lg, gap: space.md, maxWidth: 520, width: '100%', alignSelf: 'flex-start' },
  currency: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: minTouch + 4 },
  field: { gap: space.xs },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.sm,
    backgroundColor: color.fill,
    paddingLeft: space.md,
    paddingRight: space.xs,
    minHeight: minTouch + 4,
  },
  // minWidth 0: web inputs otherwise keep an intrinsic width and push the trailing button out.
  input: { flex: 1, minWidth: 0, minHeight: minTouch, fontFamily: font.regular, fontSize: 16, color: color.text },
  trailing: { minHeight: minTouch, minWidth: minTouch, paddingHorizontal: space.sm, flexShrink: 0, justifyContent: 'center', alignItems: 'center' },
});

import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { brand, loginSchema, type LoginInput } from '@werkpilot/shared';
import { colors, minTouchTarget, radius, spacing } from '@werkpilot/ui-tokens';

type Props = {
  /** Returns an error message, or null on success. */
  onSubmit: (input: LoginInput) => Promise<string | null>;
};

export function LoginForm({ onSubmit }: Props) {
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function submit() {
    const parsed = loginSchema.safeParse({ email: email.trim(), password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? null);
      return;
    }
    setPending(true);
    setError(await onSubmit(parsed.data));
    setPending(false);
  }

  return (
    <View style={styles.container}>
      <Text style={styles.brand}>{brand.name}</Text>
      <Text style={styles.title}>{t('auth.title')}</Text>
      <Text style={styles.label}>{t('auth.email')}</Text>
      <TextInput
        testID="email"
        accessibilityLabel={t('auth.email')}
        style={styles.input}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
      />
      <Text style={styles.label}>{t('auth.password')}</Text>
      <TextInput
        testID="password"
        accessibilityLabel={t('auth.password')}
        style={styles.input}
        secureTextEntry
        autoComplete="password"
        value={password}
        onChangeText={setPassword}
        onSubmitEditing={submit}
      />
      {error ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      ) : null}
      <Pressable
        testID="submit"
        accessibilityRole="button"
        disabled={pending}
        onPress={submit}
        style={({ pressed }) => [styles.button, (pressed || pending) && { opacity: 0.7 }]}>
        {pending ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>{t('auth.submit')}</Text>}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { width: '100%', maxWidth: 420, gap: spacing.sm, padding: spacing.xl },
  brand: { color: colors.primary[600], fontWeight: '700', letterSpacing: 0.5 },
  title: { fontSize: 26, fontWeight: '600', color: colors.neutral[900], marginBottom: spacing.md },
  label: { fontSize: 14, fontWeight: '500', color: colors.neutral[800], marginTop: spacing.sm },
  input: {
    minHeight: minTouchTarget,
    borderWidth: 1,
    borderColor: colors.neutral[200],
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.neutral[0],
    fontSize: 16,
  },
  error: { color: colors.danger, marginTop: spacing.sm },
  button: {
    minHeight: minTouchTarget,
    marginTop: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: colors.primary[600],
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
});

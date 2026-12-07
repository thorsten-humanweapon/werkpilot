import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { roleLabels } from '@werkpilot/shared';
import { colors, minTouchTarget, radius, spacing } from '@werkpilot/ui-tokens';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { useProfile } from '@/lib/useProfile';

export default function ProfileScreen() {
  const { t } = useTranslation();
  const { session } = useAuth();
  const { data, isLoading } = useProfile();

  return (
    <ScrollView contentContainerStyle={styles.container}>
      {isLoading || !data ? (
        <ActivityIndicator />
      ) : (
        <>
          <Text style={styles.name} testID="profile-name">{data.profile.full_name}</Text>
          <Text style={styles.email}>{session?.user.email}</Text>
          <Row label={t('profile.workspace')} value={data.workspace?.name} testID="profile-workspace" />
          <Row label={t('profile.role')} value={roleLabels[data.profile.role]} />
          <Row label={t('profile.jobTitle')} value={data.profile.job_title ?? t('profile.none')} />
          <Row label={t('profile.groups')} value={data.groups.join(', ') || t('profile.none')} />
        </>
      )}
      <Pressable
        testID="logout"
        accessibilityRole="button"
        style={styles.button}
        onPress={() => supabase.auth.signOut()}>
        <Text style={styles.buttonText}>{t('auth.logout')}</Text>
      </Pressable>
    </ScrollView>
  );
}

function Row({ label, value, testID }: { label: string; value?: string | null; testID?: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value} testID={testID}>{value ?? '–'}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.xl, gap: spacing.md, backgroundColor: colors.neutral[50], flexGrow: 1 },
  name: { fontSize: 22, fontWeight: '600', color: colors.neutral[900] },
  email: { color: colors.neutral[600], marginBottom: spacing.md },
  row: { borderTopWidth: 1, borderTopColor: colors.neutral[200], paddingTop: spacing.sm },
  label: { fontSize: 12, color: colors.neutral[600] },
  value: { fontSize: 16, color: colors.neutral[900] },
  button: {
    marginTop: spacing.xl,
    minHeight: minTouchTarget,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: { color: colors.danger, fontWeight: '600', fontSize: 16 },
});

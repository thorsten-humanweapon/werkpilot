import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors, spacing } from '@werkpilot/ui-tokens';

export function Placeholder({ title }: { title: string }) {
  const { t } = useTranslation();
  return (
    <View style={styles.container}>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.text}>{t('placeholder')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: spacing.xl, gap: spacing.sm, backgroundColor: colors.neutral[50] },
  title: { fontSize: 22, fontWeight: '600', color: colors.neutral[900] },
  text: { color: colors.neutral[600] },
});

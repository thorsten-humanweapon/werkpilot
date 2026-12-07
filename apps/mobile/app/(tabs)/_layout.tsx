import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { Tabs } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { mobileTabs } from '@werkpilot/shared';
import { colors } from '@werkpilot/ui-tokens';


type TabKey = (typeof mobileTabs)[number]['key'];

const icons: Record<TabKey, SymbolViewProps['name']> = {
  'work-orders': { ios: 'wrench.and.screwdriver', android: 'build', web: 'build' },
  assets: { ios: 'gearshape.2', android: 'precision_manufacturing', web: 'precision_manufacturing' },
  report: { ios: 'exclamationmark.bubble', android: 'report', web: 'report' },
  search: { ios: 'qrcode.viewfinder', android: 'qr_code_scanner', web: 'qr_code_scanner' },
  profile: { ios: 'person.crop.circle', android: 'account_circle', web: 'account_circle' },
};

export default function TabLayout() {
  const { t } = useTranslation();
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.primary[600],
        tabBarInactiveTintColor: colors.neutral[400],
      }}>
      {mobileTabs.map((tab) => (
        <Tabs.Screen
          key={tab.key}
          name={tab.key === 'work-orders' ? 'index' : tab.key}
          options={{
            title: t(`tabs.${tab.key}`),
            tabBarButtonTestID: `tab-${tab.key}`,
            tabBarIcon: ({ color }) => <SymbolView name={icons[tab.key]} tintColor={color} size={26} />,
          }}
        />
      ))}
    </Tabs>
  );
}

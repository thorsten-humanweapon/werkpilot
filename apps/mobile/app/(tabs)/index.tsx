import { useTranslation } from 'react-i18next';
import { Placeholder } from '@/components/Placeholder';

export default function WorkOrdersScreen() {
  const { t } = useTranslation();
  return <Placeholder title={t('tabs.work-orders')} />;
}

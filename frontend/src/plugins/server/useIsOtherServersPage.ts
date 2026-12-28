import { useLocation } from 'react-router';
import { useDefaultServersTab } from '@/plugins/server/useDefaultServersTab.ts';

export function useIsOtherServersPage(): boolean {
  const { pathname } = useLocation();
  const [defaultServersTab] = useDefaultServersTab();

  return pathname === '/others' || (pathname === '/' && defaultServersTab === 'others');
}

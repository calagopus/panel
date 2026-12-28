import { useLocation } from 'react-router';

export function useIsOtherServersPage(): boolean {
  const { pathname } = useLocation();

  return pathname === '/instances/others';
}

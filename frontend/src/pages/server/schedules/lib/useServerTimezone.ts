import { useServerStore } from '@/stores/server.ts';

export const useServerTimezone = () => useServerStore((state) => state.server.timezone) || 'UTC';

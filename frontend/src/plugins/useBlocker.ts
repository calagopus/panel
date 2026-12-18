import { Action, Transition } from 'history';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useHistory } from '@/providers/contexts/historyContext.ts';

export type BlockerState = 'idle' | 'blocked' | 'proceeding';

export interface CustomBlocker {
  state: BlockerState;
  reset: () => void;
  proceed: () => void;
}

export function useBlocker(
  when: boolean,
  ignoreQueryChanges: boolean = false,
  shouldBlock?: (transition: Transition) => boolean,
): CustomBlocker {
  const history = useHistory();
  const [state, setState] = useState<BlockerState>('idle');

  const txRef = useRef<Transition | null>(null);
  const unblockRef = useRef<(() => void) | null>(null);
  const shouldBlockRef = useRef(shouldBlock);

  useEffect(() => {
    shouldBlockRef.current = shouldBlock;
  });

  useEffect(() => {
    if (!when || !history) {
      setState('idle');
      return;
    }

    let unblock: () => void;

    const register = () => {
      unblock = history.block(handleBlock);
      unblockRef.current = unblock;
    };

    const allow = (transition: Transition) => {
      unblock();

      if (transition.action !== Action.Pop) {
        transition.retry();
        register();
        return;
      }

      let reverting = false;
      const handlePopState = () => {
        if (!reverting && history.location.key !== transition.location.key) {
          reverting = true;
          return;
        }

        window.removeEventListener('popstate', handlePopState);
        register();
      };

      window.addEventListener('popstate', handlePopState);
      unblockRef.current = () => window.removeEventListener('popstate', handlePopState);
      transition.retry();
    };

    const handleBlock = (transition: Transition) => {
      if (
        (ignoreQueryChanges && history.location.pathname === transition.location.pathname) ||
        (shouldBlockRef.current && !shouldBlockRef.current(transition))
      ) {
        allow(transition);
        return;
      }

      txRef.current = transition;
      unblockRef.current = unblock;
      setState('blocked');
    };

    register();

    return () => {
      if (unblockRef.current) {
        unblockRef.current();
      }
    };
  }, [history, when, ignoreQueryChanges]);

  const proceed = useCallback(() => {
    if (txRef.current && unblockRef.current) {
      setState('proceeding');

      unblockRef.current();
      txRef.current.retry();

      txRef.current = null;
      unblockRef.current = null;
      setState('idle');
    }
  }, []);

  const reset = useCallback(() => {
    txRef.current = null;
    setState('idle');
  }, []);

  return { state, reset, proceed };
}

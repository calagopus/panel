import { MouseEvent, useCallback, useEffect, useState } from 'react';
import { z } from 'zod';
import { ObjectSet } from '@/lib/objectSet.ts';
import { serverSchema } from '@/lib/schemas/server/server.ts';
import { useSelectKeyHeld } from '@/plugins/selection/useSelectKeyHeld.ts';

type Server = z.infer<typeof serverSchema>;

const emptySelection = () => new ObjectSet<Server, 'uuid'>('uuid');

export function useServerSelection(items?: readonly Server[]) {
  const [selected, setSelected] = useState(emptySelection);
  const sKeyPressedRef = useSelectKeyHeld();

  useEffect(() => {
    if (!items) return;

    setSelected((previous) => {
      const visible = items.filter((server) => previous.has(server));

      return visible.length === previous.size ? previous : emptySelection().add(...visible);
    });
  }, [items]);

  const toggleMany = useCallback((servers: Server[], isSelected: boolean) => {
    setSelected((previous) => {
      const next = previous.clone();
      for (const server of servers) {
        if (isSelected) {
          next.add(server);
        } else {
          next.delete(server);
        }
      }
      return next;
    });
  }, []);

  const toggle = useCallback((server: Server, isSelected: boolean) => toggleMany([server], isSelected), [toggleMany]);

  const clear = useCallback(() => setSelected(emptySelection()), []);

  const handleClick = useCallback(
    (server: Server, event: MouseEvent) => {
      if (!sKeyPressedRef.current) return;

      event.preventDefault();
      event.stopPropagation();
      setSelected((previous) => {
        const next = previous.clone();
        if (!next.delete(server)) {
          next.add(server);
        }
        return next;
      });
    },
    [sKeyPressedRef],
  );

  return { selected, toggle, toggleMany, clear, handleClick, sKeyPressedRef };
}

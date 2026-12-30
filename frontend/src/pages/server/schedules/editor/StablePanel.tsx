import { ReactNode, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

export function useStablePanel(children: ReactNode) {
  const [host] = useState(() => document.createElement('div'));

  return { panel: createPortal(children, host), slot: <PanelSlot host={host} /> };
}

function PanelSlot({ host }: { host: HTMLElement }) {
  const slot = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    slot.current?.append(host);
  }, [host]);

  return <div ref={slot} />;
}

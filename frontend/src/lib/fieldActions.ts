import type { ReactNode } from 'react';
import { z } from 'zod';
import type { IconLike } from '@/elements/data-display/Icon.tsx';
import type { LazyString } from '@/lib/lazy.ts';
import type { adminEggSchema } from '@/lib/schemas/admin/eggs.ts';
import type { adminLocationSchema } from '@/lib/schemas/admin/locations.ts';
import type { adminNestSchema } from '@/lib/schemas/admin/nests.ts';
import type { fullUserSchema } from '@/lib/schemas/user.ts';

export interface FieldActionTargets {
  'admin.servers.owner': z.infer<typeof fullUserSchema>;
  'admin.servers.egg': { egg: z.infer<typeof adminEggSchema>; nest: z.infer<typeof adminNestSchema> };
  'admin.nodes.location': z.infer<typeof adminLocationSchema>;
  'admin.eggRepositories.defaultNest': z.infer<typeof adminNestSchema>;
  'admin.eggRepositories.installNest': z.infer<typeof adminNestSchema>;
}

export type FieldActionTarget = keyof FieldActionTargets;

export interface FieldActionContext<Item> {
  search: string;
  onSelect: (item: Item) => void;
}

export interface FieldActionModalProps {
  opened: boolean;
  onClose: () => void;
}

interface BaseFieldAction {
  id: string;
  label: LazyString;
  description?: LazyString;
  icon?: IconLike;
  permission?: string | string[];
}

export type FieldAction = BaseFieldAction &
  (
    | { onClick: () => void; renderModal?: never }
    | { renderModal: (props: FieldActionModalProps) => ReactNode; onClick?: never }
  );

export type FieldActionFactory<Item> = (context: FieldActionContext<Item>) => FieldAction | null;

export function resolveFieldActions<Item>(
  factories: FieldActionFactory<Item>[],
  context: FieldActionContext<Item>,
): FieldAction[] {
  const actions = new Map<string, FieldAction>();

  for (const factory of factories) {
    const action = factory(context);
    if (action) actions.set(action.id, action);
  }

  return [...actions.values()];
}

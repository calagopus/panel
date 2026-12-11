import { ContainerRegistry, Registry } from 'shared';
import { z } from 'zod';
import type { Props as ContainerProps } from '@/elements/containers/ServerContentContainer.tsx';
import { serverSchema } from '@/lib/schemas/server/server.ts';
import { serverSubuserSchema } from '@/lib/schemas/server/subusers.ts';
import { ComponentListRegistry } from '../../slices/componentList.ts';
import { ContextMenuRegistry } from '../../slices/contextMenu.ts';

type PermissionFilter = (permission: string, server: z.infer<typeof serverSchema>) => boolean;

export class SubusersRegistry implements Registry {
  public mergeFrom(other: this): this {
    this.container.mergeFrom(other.container);
    this.actionBar.mergeFrom(other.actionBar);
    this.subuserContextMenu.mergeFrom(other.subuserContextMenu);
    this.permissionFilters.push(...other.permissionFilters);

    return this;
  }

  /** @since 1.0.0 */
  public container: ContainerRegistry<ContainerProps> = new ContainerRegistry();
  /** @since 1.2.3 */
  public actionBar: ComponentListRegistry = new ComponentListRegistry();
  /** @since 1.0.0 */
  public subuserContextMenu: ContextMenuRegistry<{ subuser: z.infer<typeof serverSubuserSchema> }> =
    new ContextMenuRegistry();
  /**
   * Predicates over full permission keys like `connections.read`; a key is offered to subusers only if every filter returns true.
   * Hidden permissions a subuser already holds are kept when saving.
   * @since 1.3.0
   */
  public permissionFilters: PermissionFilter[] = [];

  /** @since 1.0.0 */
  public enterContainer(callback: (registry: ContainerRegistry<ContainerProps>) => unknown): this {
    callback(this.container);
    return this;
  }

  /** @since 1.2.3 */
  public enterActionBar(callback: (registry: ComponentListRegistry) => unknown): this {
    callback(this.actionBar);
    return this;
  }

  /** @since 1.0.0 */
  public enterSubuserContextMenu(
    callback: (registry: ContextMenuRegistry<{ subuser: z.infer<typeof serverSubuserSchema> }>) => unknown,
  ): this {
    callback(this.subuserContextMenu);
    return this;
  }

  /** @since 1.3.0 */
  public addPermissionFilter(filter: PermissionFilter): this {
    this.permissionFilters.push(filter);

    return this;
  }
}

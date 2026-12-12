import { ContainerRegistry, Registry } from 'shared';
import { ContextMenuRegistry } from 'shared/src/registries/slices/contextMenu';
import { z } from 'zod';
import type { Props as ContainerProps } from '@/elements/containers/AdminContentContainer.tsx';
import { adminApiKeySchema } from '@/lib/schemas/admin/adminApiKeys.ts';

export class AdminApiKeysRegistry implements Registry {
  public mergeFrom(other: this): this {
    this.container.mergeFrom(other.container);
    this.adminApiKeyContextMenu.mergeFrom(other.adminApiKeyContextMenu);

    return this;
  }

  /** @since 1.3.0 */
  public container: ContainerRegistry<ContainerProps> = new ContainerRegistry();
  /** @since 1.3.0 */
  public adminApiKeyContextMenu: ContextMenuRegistry<{ adminApiKey: z.infer<typeof adminApiKeySchema> }> =
    new ContextMenuRegistry();

  /** @since 1.3.0 */
  public enterContainer(callback: (registry: ContainerRegistry<ContainerProps>) => unknown): this {
    callback(this.container);
    return this;
  }

  /** @since 1.3.0 */
  public enterAdminApiKeyContextMenu(
    callback: (registry: ContextMenuRegistry<{ adminApiKey: z.infer<typeof adminApiKeySchema> }>) => unknown,
  ): this {
    callback(this.adminApiKeyContextMenu);
    return this;
  }
}

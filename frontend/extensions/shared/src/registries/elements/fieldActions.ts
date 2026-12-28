import { Registry } from 'shared';
import type { FieldActionFactory, FieldActionTarget, FieldActionTargets } from '@/lib/fieldActions.ts';

export class FieldActionRegistry implements Registry {
  private readonly actions = new Map<FieldActionTarget, FieldActionFactory<never>[]>();

  public mergeFrom(other: this): this {
    for (const [target, factories] of other.actions) {
      this.actions.set(target, [...(this.actions.get(target) ?? []), ...factories]);
    }

    return this;
  }

  /** @since 1.3.0 */
  public addAction<Target extends FieldActionTarget>(
    target: Target,
    factory: FieldActionFactory<FieldActionTargets[Target]>,
  ): this {
    this.actions.set(target, [...(this.actions.get(target) ?? []), factory as unknown as FieldActionFactory<never>]);
    return this;
  }

  /** @since 1.3.0 */
  public getActions<Target extends FieldActionTarget>(
    target: Target,
  ): FieldActionFactory<FieldActionTargets[Target]>[] {
    return (this.actions.get(target) ?? []) as unknown as FieldActionFactory<FieldActionTargets[Target]>[];
  }
}

import { useCallback, useState } from 'react';
import { httpErrorToHuman, isCancelledError } from '@/api/axios.ts';
import createScheduleStep from '@/api/server/schedules/steps/createScheduleStep.ts';
import deleteScheduleStep from '@/api/server/schedules/steps/deleteScheduleStep.ts';
import duplicateScheduleStep from '@/api/server/schedules/steps/duplicateScheduleStep.ts';
import getScheduleSteps from '@/api/server/schedules/steps/getScheduleSteps.ts';
import updateScheduleStep from '@/api/server/schedules/steps/updateScheduleStep.ts';
import updateScheduleStepsOrder from '@/api/server/schedules/steps/updateScheduleStepsOrder.ts';
import { useToast } from '@/providers/ToastProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useServerStoreApi } from '@/stores/server.ts';
import type { Step, StepAction } from '../types.ts';
import { blockRange, deletionOrder, insertAt, moveBlock, sortSteps } from '../lib/flow.ts';

export type StepActions = ReturnType<typeof useStepActions>;

export function useStepActions(serverUuid: string, scheduleUuid: string) {
  const { t } = useTranslations();
  const { addToast } = useToast();
  const store = useServerStoreApi();
  const [busy, setBusy] = useState(false);

  const current = useCallback(() => sortSteps(store.getState().scheduleSteps), [store]);

  const commit = useCallback(
    (steps: Step[]) => {
      if (store.getState().schedule?.uuid === scheduleUuid) store.getState().setScheduleSteps(steps);
    },
    [store, scheduleUuid],
  );

  const commitOrder = useCallback(
    async (steps: Step[]) => {
      commit(steps);
      await updateScheduleStepsOrder(
        serverUuid,
        scheduleUuid,
        steps.map((step) => step.uuid),
      );
    },
    [commit, serverUuid, scheduleUuid],
  );

  const run = useCallback(
    async <T>(work: () => Promise<T>, success?: string): Promise<T | undefined> => {
      setBusy(true);

      try {
        const result = await work();
        if (success) addToast(success, 'success');
        return result;
      } catch (error) {
        if (!isCancelledError(error)) addToast(httpErrorToHuman(error), 'error');
        await getScheduleSteps(serverUuid, scheduleUuid)
          .then(commit)
          .catch(() => undefined);
        return undefined;
      } finally {
        setBusy(false);
      }
    },
    [addToast, commit, serverUuid, scheduleUuid],
  );

  const orRemove = async (work: (created: Step[]) => Promise<void>) => {
    const created: Step[] = [];

    try {
      await work(created);
      return created;
    } catch (error) {
      await Promise.allSettled(created.map((step) => deleteScheduleStep(serverUuid, scheduleUuid, step.uuid)));
      throw error;
    }
  };

  const create = (action: StepAction, indexOf: (steps: Step[]) => number) =>
    run(async () => {
      const index = indexOf(current());
      const created = await orRemove(async (created) => {
        created.push(await createScheduleStep(serverUuid, scheduleUuid, { action, order: index + 1 }));
        if (action.type === 'if') {
          created.push(
            await createScheduleStep(serverUuid, scheduleUuid, { action: { type: 'end_if' }, order: index + 2 }),
          );
        }

        await commitOrder(insertAt(current(), index, created));
      });

      return created[0];
    });

  const update = (step: Step, action: StepAction) =>
    run(
      async () => {
        await updateScheduleStep(serverUuid, scheduleUuid, step.uuid, { action, order: step.order });
        commit(current().map((other) => (other.uuid === step.uuid ? { ...other, action } : other)));

        return true;
      },
      t('pages.server.schedules.toast.step.updated', {}),
    );

  const remove = (step: Step) =>
    run(async () => {
      const steps = current();
      const index = steps.findIndex((other) => other.uuid === step.uuid);
      if (index === -1) return true;

      const [start, end] = blockRange(steps, index);
      for (const target of deletionOrder(steps.slice(start, end + 1))) {
        await deleteScheduleStep(serverUuid, scheduleUuid, target.uuid);
        commit(current().filter((other) => other.uuid !== target.uuid));
      }

      return true;
    });

  const duplicate = (step: Step) =>
    run(async () => {
      const steps = current();
      const index = steps.findIndex((other) => other.uuid === step.uuid);
      if (index === -1) return;

      const [start, end] = blockRange(steps, index);
      await orRemove(async (created) => {
        for (const source of steps.slice(start, end + 1)) {
          created.push(await duplicateScheduleStep(serverUuid, scheduleUuid, source.uuid));
        }

        await commitOrder(insertAt(current(), end + 1, created));
      });
    });

  const move = (from: number, to: number) => run(() => commitOrder(moveBlock(current(), from, to)));

  return { busy, create, update, remove, duplicate, move };
}

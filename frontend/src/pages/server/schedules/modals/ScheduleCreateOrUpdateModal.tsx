import { faMinus, faPlus } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { ModalProps } from '@mantine/core';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { z } from 'zod';
import createSchedule from '@/api/server/schedules/createSchedule.ts';
import updateSchedule from '@/api/server/schedules/updateSchedule.ts';
import ActionIcon from '@/elements/buttons/ActionIcon.tsx';
import Button from '@/elements/buttons/Button.tsx';
import Select from '@/elements/input/Select.tsx';
import Switch from '@/elements/input/Switch.tsx';
import TextInput from '@/elements/input/TextInput.tsx';
import Divider from '@/elements/layout/Divider.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import FormModal from '@/elements/modals/FormModal.tsx';
import FormModalFooter from '@/elements/modals/FormModalFooter.tsx';
import Title from '@/elements/typography/Title.tsx';
import { mappingToSelectData, scheduleTriggerDefaultMapping, scheduleTriggerLabelMapping } from '@/lib/enums.ts';
import { queryKeys } from '@/lib/queryKeys.ts';
import {
  serverScheduleSchema,
  serverScheduleTriggerSchema,
  serverScheduleUpdateSchema,
} from '@/lib/schemas/server/schedules.ts';
import { useModalForm } from '@/plugins/form/useModalForm.ts';
import { useServerCan } from '@/plugins/usePermissions.ts';
import { useToast } from '@/providers/ToastProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useServerStore } from '@/stores/server.ts';
import { TriggerExtraForm, TriggerInlineForm } from '../triggers/TriggerForm.tsx';

type Props = ModalProps & {
  propSchedule?: z.infer<typeof serverScheduleSchema>;
  onScheduleUpdate?: (schedule: Omit<z.infer<typeof serverScheduleUpdateSchema>, 'condition'>) => void;
};

export default function ScheduleCreateOrUpdateModal({ propSchedule, onScheduleUpdate, ...props }: Props) {
  const { t } = useTranslations();
  const { addToast } = useToast();
  const server = useServerStore((state) => state.server);
  const canReadConsole = useServerCan('control.read-console');
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const { form, handleClose, handleSubmit, loading, isDirty } = useModalForm<
    z.infer<typeof serverScheduleUpdateSchema>
  >({
    initialValues: {
      name: '',
      enabled: true,
      triggers: [],
      condition: {
        type: 'none',
      },
    },
    schema: serverScheduleUpdateSchema,
    onClose: props.onClose,
    onSubmit: async (values) => {
      if (propSchedule?.uuid) {
        const { condition: _condition, ...settings } = values;
        await updateSchedule(server.uuid, propSchedule.uuid, settings);
        addToast(t('pages.server.schedules.toast.updated', {}), 'success');
        onScheduleUpdate?.(settings);
      } else {
        const schedule = await createSchedule(server.uuid, values);
        addToast(t('pages.server.schedules.toast.created', {}), 'success');
        queryClient.invalidateQueries({ queryKey: queryKeys.server(server.uuid).schedules.all() });
        navigate(`/server/${server.uuidShort}/schedules/${schedule.uuid}`);
      }
    },
  });

  const nextTriggerKey = useRef(0);
  const newTriggerKey = () => `trigger-${nextTriggerKey.current++}`;
  const [triggerKeys, setTriggerKeys] = useState<string[]>([]);

  useEffect(() => {
    if (props.opened) {
      setTriggerKeys((propSchedule?.triggers ?? []).map(() => newTriggerKey()));
    }
  }, [props.opened]);

  useEffect(() => {
    if (propSchedule && props.opened) {
      const values = {
        name: propSchedule.name,
        enabled: propSchedule.enabled,
        triggers: propSchedule.triggers,
        condition: propSchedule.condition,
      };

      form.setValues(values);
      form.resetDirty(values);
    }
  }, [props.opened]);

  const removeTrigger = (index: number) => {
    form.removeListItem('triggers', index);
    setTriggerKeys((keys) => keys.filter((_, i) => i !== index));
  };

  const addTrigger = () => {
    form.insertListItem('triggers', scheduleTriggerDefaultMapping.cron);
    setTriggerKeys((keys) => [...keys, newTriggerKey()]);
  };

  return (
    <FormModal
      title={
        propSchedule?.uuid
          ? t('pages.server.schedules.modal.updateSchedule.title', {})
          : t('pages.server.schedules.modal.createSchedule.title', {})
      }
      isDirty={isDirty}
      loading={loading}
      size='lg'
      {...props}
      onClose={handleClose}
      onSubmit={handleSubmit}
    >
      <Stack>
        <TextInput label={t('pages.server.schedules.form.scheduleName', {})} {...form.getInputProps('name')} />

        <Switch
          label={t('common.form.enabled', {})}
          name='enabled'
          {...form.getInputProps('enabled', { type: 'checkbox' })}
        />

        <div>
          <Title order={4} mb='sm'>
            {t('pages.server.schedules.form.triggersList', {})}
          </Title>
          {form.values.triggers.map((_, index) => (
            <div key={triggerKeys[index] ?? `trigger-index-${index}`} className='flex flex-col'>
              {index !== 0 && <Divider my='sm' />}

              <div className='flex flex-row items-end space-x-2 mb-2'>
                <Select
                  label={t('pages.server.schedules.form.triggerNumber', { number: index + 1 })}
                  className='flex-1'
                  data={mappingToSelectData(scheduleTriggerLabelMapping).map((item) => ({
                    ...item,
                    disabled: item.value === 'console_line' && !canReadConsole,
                  }))}
                  value={form.values.triggers[index].type}
                  onChange={(type) =>
                    type &&
                    form.setFieldValue(
                      `triggers.${index}`,
                      scheduleTriggerDefaultMapping[type as z.infer<typeof serverScheduleTriggerSchema>['type']],
                    )
                  }
                />

                <TriggerInlineForm form={form} index={index} scheduleUuid={propSchedule?.uuid} />

                <ActionIcon
                  size='input-sm'
                  color='red'
                  variant='light'
                  aria-label={t('common.button.remove', {})}
                  onClick={() => removeTrigger(index)}
                >
                  <FontAwesomeIcon icon={faMinus} />
                </ActionIcon>
              </div>

              <TriggerExtraForm form={form} index={index} />
            </div>
          ))}

          <Button onClick={addTrigger} mt='md' variant='light' leftSection={<FontAwesomeIcon icon={faPlus} />}>
            {t('pages.server.schedules.button.addTrigger', {})}
          </Button>
        </div>

        <FormModalFooter
          submitLabel={propSchedule?.uuid ? t('common.button.update', {}) : t('common.button.create', {})}
          loading={loading}
          disabled={!form.isValid()}
          onClose={handleClose}
        />
      </Stack>
    </FormModal>
  );
}

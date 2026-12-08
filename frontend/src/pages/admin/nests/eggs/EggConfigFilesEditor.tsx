import { faFileText, faMinus, faPlus } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { UseFormReturnType } from '@mantine/form';
import { useState } from 'react';
import { z } from 'zod';
import ActionIcon from '@/elements/buttons/ActionIcon.tsx';
import Button from '@/elements/buttons/Button.tsx';
import Card from '@/elements/data-display/Card.tsx';
import TitleCard from '@/elements/data-display/TitleCard.tsx';
import Select from '@/elements/input/Select.tsx';
import Switch from '@/elements/input/Switch.tsx';
import TextInput from '@/elements/input/TextInput.tsx';
import Group from '@/elements/layout/Group.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import Text from '@/elements/typography/Text.tsx';
import { processConfigurationParserLabelMapping } from '@/lib/enums.ts';
import { adminEggUpdateSchema } from '@/lib/schemas/admin/eggs.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import EggConfigFileReplaceEditor from './EggConfigFileReplaceEditor.tsx';

export default function EggConfigFilesEditor({
  form,
}: {
  form: UseFormReturnType<z.infer<typeof adminEggUpdateSchema>>;
}) {
  const { t } = useTranslations();
  const [listVersion, setListVersion] = useState(0);

  return (
    <TitleCard
      title={t('pages.admin.nests.tabs.eggs.page.tabs.general.page.card.configFiles', {})}
      icon={<FontAwesomeIcon icon={faFileText} size='sm' />}
    >
      {form.getValues().configFiles.length === 0 ? (
        <Text size='sm' c='dimmed' mb='xs'>
          {t('pages.admin.nests.tabs.eggs.page.tabs.general.page.emptyConfigFiles', {})}
        </Text>
      ) : (
        form.getValues().configFiles.map((_, index) => (
          <Card key={`${listVersion}-${index}`} className='flex flex-row! justify-between mb-2'>
            <Stack w='100%'>
              <Group grow>
                <TextInput
                  withAsterisk
                  label={t('common.form.filePath', {})}
                  key={form.key(`configFiles.${index}.file`)}
                  {...form.getInputProps(`configFiles.${index}.file`)}
                />
                <Select
                  withAsterisk
                  label={t('pages.admin.nests.tabs.eggs.page.tabs.general.page.form.parser', {})}
                  data={Object.entries(processConfigurationParserLabelMapping).map(([value, label]) => ({
                    label,
                    value,
                  }))}
                  key={form.key(`configFiles.${index}.parser`)}
                  {...form.getInputProps(`configFiles.${index}.parser`)}
                />
              </Group>

              <Switch
                label={t('pages.admin.nests.tabs.eggs.page.tabs.general.page.form.createNewFile', {})}
                description={t('pages.admin.nests.tabs.eggs.page.tabs.general.page.form.createNewFileDescription', {})}
                key={form.key(`configFiles.${index}.createNew`)}
                {...form.getInputProps(`configFiles.${index}.createNew`, {
                  type: 'checkbox',
                })}
              />

              <EggConfigFileReplaceEditor form={form} index={index} />
            </Stack>

            <ActionIcon
              color='red'
              variant='light'
              size='input-md'
              className='ml-4'
              onClick={() => {
                form.removeListItem('configFiles', index);
                setListVersion((v) => v + 1);
              }}
            >
              <FontAwesomeIcon icon={faMinus} />
            </ActionIcon>
          </Card>
        ))
      )}

      <Button
        variant='light'
        onClick={() =>
          form.insertListItem('configFiles', {
            file: '',
            parser: 'file',
            createNew: true,
            replace: [],
          })
        }
        className='w-fit!'
        leftSection={<FontAwesomeIcon icon={faPlus} />}
      >
        {t('pages.admin.nests.tabs.eggs.page.tabs.general.page.button.addConfigFile', {})}
      </Button>
    </TitleCard>
  );
}

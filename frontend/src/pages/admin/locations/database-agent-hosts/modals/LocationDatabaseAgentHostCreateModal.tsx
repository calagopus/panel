import { ModalProps } from '@mantine/core';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { z } from 'zod';
import getDatabaseAgentHosts from '@/api/admin/database-agent-hosts/getDatabaseAgentHosts.ts';
import createLocationDatabaseAgentHost from '@/api/admin/locations/database-agent-hosts/createLocationDatabaseAgentHost.ts';
import { httpErrorToHuman } from '@/api/axios.ts';
import Button from '@/elements/buttons/Button.tsx';
import Select from '@/elements/input/Select.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import { Modal, ModalFooter } from '@/elements/modals/Modal.tsx';
import { queryKeys } from '@/lib/queryKeys.ts';
import { adminDatabaseAgentHostSchema } from '@/lib/schemas/admin/databaseAgentHosts.ts';
import { adminLocationSchema } from '@/lib/schemas/admin/locations.ts';
import { useInfiniteSearchableResource } from '@/plugins/resource/useInfiniteSearchableResource.ts';
import { useToast } from '@/providers/ToastProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

export default function LocationDatabaseAgentHostCreateModal({
  location,
  ...props
}: ModalProps & { location: z.infer<typeof adminLocationSchema> }) {
  const { t } = useTranslations();
  const { addToast } = useToast();
  const queryClient = useQueryClient();

  const [loading, setLoading] = useState(false);
  const [databaseAgentHost, setDatabaseAgentHost] = useState<z.infer<typeof adminDatabaseAgentHostSchema> | null>(null);

  const databaseAgentHosts = useInfiniteSearchableResource<z.infer<typeof adminDatabaseAgentHostSchema>>({
    queryKey: queryKeys.admin.databaseAgentHosts.all(),
    fetcher: (page, search) => getDatabaseAgentHosts(page, search),
  });

  useEffect(() => {
    if (!props.opened) {
      setDatabaseAgentHost(null);
      databaseAgentHosts.setSearch('');
    }
  }, [props.opened]);

  const doCreate = () => {
    if (!databaseAgentHost) {
      return;
    }

    setLoading(true);

    createLocationDatabaseAgentHost(location.uuid, databaseAgentHost.uuid)
      .then(() => {
        addToast(t('pages.admin.locations.tabs.databaseAgentHosts.page.toast.created', {}), 'success');

        props.onClose();
        queryClient.invalidateQueries({ queryKey: queryKeys.admin.locations.databaseAgentHosts(location.uuid) });
      })
      .catch((msg) => {
        addToast(httpErrorToHuman(msg), 'error');
      })
      .finally(() => setLoading(false));
  };

  return (
    <Modal title={t('pages.admin.locations.tabs.databaseAgentHosts.page.modal.create.title', {})} {...props}>
      <Stack>
        <Select
          withAsterisk
          label={t('common.form.databaseAgentHost', {})}
          value={databaseAgentHost?.uuid ?? null}
          onChange={(value) =>
            setDatabaseAgentHost(databaseAgentHosts.items.find((host) => host.uuid === value) ?? null)
          }
          data={databaseAgentHosts.items.map((host) => ({ value: host.uuid, label: host.name }))}
          searchable
          searchValue={databaseAgentHosts.search}
          onSearchChange={databaseAgentHosts.setSearch}
          infiniteScroll={databaseAgentHosts.infiniteScroll}
          loading={databaseAgentHosts.loading}
          nothingFoundMessage={
            databaseAgentHosts.search ? undefined : t('elements.resourceSelectModal.empty.databaseAgentHosts', {})
          }
        />

        <ModalFooter>
          <Button onClick={doCreate} loading={loading} disabled={!databaseAgentHost}>
            {t('common.button.create', {})}
          </Button>
          <Button variant='default' onClick={props.onClose}>
            {t('common.button.close', {})}
          </Button>
        </ModalFooter>
      </Stack>
    </Modal>
  );
}

import { faBan, faExclamationTriangle, faPlus, faShieldHalved, faUpload } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { ComponentProps, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { z } from 'zod';
import { httpErrorToHuman } from '@/api/axios.ts';
import getFirewall from '@/api/server/firewall/getFirewall.ts';
import updateFirewall from '@/api/server/firewall/updateFirewall.ts';
import Button from '@/elements/buttons/Button.tsx';
import { ServerCan } from '@/elements/Can.tsx';
import ServerContentContainer from '@/elements/containers/ServerContentContainer.tsx';
import { DndContainer, DndItem, SortableItem } from '@/elements/dnd/DragAndDrop.tsx';
import Alert from '@/elements/feedback/Alert.tsx';
import EmptyState from '@/elements/feedback/EmptyState.tsx';
import ImportOverlay from '@/elements/ImportOverlay.tsx';
import Group from '@/elements/layout/Group.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import ConfirmationModal from '@/elements/modals/ConfirmationModal.tsx';
import ConditionalTooltip from '@/elements/overlays/ConditionalTooltip.tsx';
import ResourceExportMenu from '@/elements/ResourceExportMenu.tsx';
import ResourceView from '@/elements/ResourceView.tsx';
import { downloadResourceFile, ResourceExportFormat } from '@/lib/download/export.ts';
import { restrictToVerticalAxis } from '@/lib/dragAndDrop.ts';
import { formatPortRanges } from '@/lib/network/ip.ts';
import { queryKeys } from '@/lib/queryKeys.ts';
import { serverFirewallEditSchema, serverFirewallRuleSchema } from '@/lib/schemas/server/firewall.ts';
import { useResourceImport } from '@/plugins/import/useResourceImport.tsx';
import { useResource } from '@/plugins/resource/useResource.ts';
import { useBlocker } from '@/plugins/useBlocker.ts';
import { useServerCan } from '@/plugins/usePermissions.ts';
import { useToast } from '@/providers/ToastProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useGlobalStore } from '@/stores/global.ts';
import { useServerStore } from '@/stores/server.ts';
import NetworkSubNavigation from '../NetworkSubNavigation.tsx';
import FirewallRuleCard from './FirewallRuleCard.tsx';
import FirewallRuleModal from './modals/FirewallRuleModal.tsx';

type Rule = z.infer<typeof serverFirewallRuleSchema>;

interface DndRule extends DndItem {
  id: string;
  rule: Rule;
}

const denyAllRule: Rule = { action: 'deny', protocols: [], sources: [], ports: null, sourceFile: null };

function isCatchAll(rule: Rule): boolean {
  return rule.protocols.length === 0 && rule.sources.length === 0 && rule.sourceFile === null && rule.ports === null;
}

function shadowedRulePositions(rules: Rule[]): number[] {
  const covers = (earlier: Rule, later: Rule): boolean => {
    if (earlier.protocols.length > 0) {
      if (later.protocols.length === 0) return false;
      if (!later.protocols.every((protocol) => earlier.protocols.includes(protocol))) return false;
    }

    if (earlier.sources.length > 0 || earlier.sourceFile !== null) {
      if (later.sources.length === 0 && later.sourceFile === null) return false;
      if (later.sourceFile !== earlier.sourceFile) return false;
      if (!later.sources.every((source) => earlier.sources.includes(source))) return false;
    }

    if (earlier.ports !== null) {
      if (later.ports === null) return false;
      if (!later.ports.every((port) => earlier.ports!.includes(port))) return false;
    }

    return true;
  };

  return rules.flatMap((rule, index) =>
    rules.slice(0, index).some((earlier) => covers(earlier, rule)) ? [index + 1] : [],
  );
}

export default function ServerFirewall() {
  const { t, tItem } = useTranslations();
  const { addToast } = useToast();
  const server = useServerStore((state) => state.server);
  const canUpdate = useServerCan('firewall.update');
  const maxRuleCount = useGlobalStore((state) => state.settings.server.maxFirewallRuleCount);
  const maxSourceCount = useGlobalStore((state) => state.settings.server.maxFirewallRuleSourceCount);

  const firewall = useResource({
    queryKey: queryKeys.server(server.uuid).firewall.all(),
    queryFn: () => getFirewall(server.uuid),
  });

  const [rules, setRules] = useState<DndRule[]>([]);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<DndRule | null>(null);
  const [deleting, setDeleting] = useState<DndRule | null>(null);
  const [creating, setCreating] = useState(false);
  const [confirmingImport, setConfirmingImport] = useState(false);
  const pendingImport = useRef<{ rules: Rule[]; resolve: () => void; reject: (error: unknown) => void } | null>(null);
  const blocker = useBlocker(dirty);
  const editCount = useRef(0);

  useEffect(() => {
    if (!firewall.data || dirty) return;

    setRules(firewall.data.rules.map((rule, index) => ({ id: `rule-${index}`, rule })));
  }, [firewall.data]);

  const replace = useCallback((next: DndRule[]) => {
    editCount.current++;
    setRules(next);
    setDirty(true);
  }, []);

  const doSave = async () => {
    setSaving(true);
    const savedEditCount = editCount.current;

    try {
      await updateFirewall(server.uuid, { rules: rules.map((item) => item.rule) });
      if (editCount.current === savedEditCount) setDirty(false);
      addToast(t('pages.server.firewall.toast.saved', {}), 'success');
      firewall.invalidate();
    } catch (error) {
      addToast(httpErrorToHuman(error), 'error');
    }

    setSaving(false);
  };

  const atRuleLimit = rules.length >= maxRuleCount;
  const ruleLimitReached = t('common.tooltip.limitReached.server', { items: tItem('firewallRule', maxRuleCount) });

  const appendRule = (rule: Rule) => replace([...rules, { id: `rule-new-${uuidv4()}`, rule }]);

  const duplicateRule = (id: string) => {
    const index = rules.findIndex((item) => item.id === id);
    if (index === -1 || atRuleLimit) return;

    replace(rules.toSpliced(index + 1, 0, { id: `rule-new-${uuidv4()}`, rule: rules[index].rule }));
  };

  const handleSaveRule = (rule: Rule) => {
    if (editing) {
      replace(rules.map((item) => (item.id === editing.id ? { ...item, rule } : item)));
    } else {
      appendRule(rule);
    }
  };

  const orderedRules = useMemo(() => rules.map((item) => item.rule), [rules]);
  const shadowed = useMemo(() => shadowedRulePositions(orderedRules), [orderedRules]);
  const defaultAllow = orderedRules.length > 0 && !orderedRules.some(isCatchAll);
  const unallocatedPorts = useMemo(() => {
    const allocated = new Set(firewall.data?.allocationPorts ?? []);
    return Array.from(new Set(orderedRules.flatMap((rule) => rule.ports ?? []))).filter((port) => !allocated.has(port));
  }, [orderedRules, firewall.data]);

  const doExport = (format: ResourceExportFormat) => {
    downloadResourceFile(serverFirewallEditSchema, { rules: orderedRules }, `firewall-${server.uuid}`, format);

    addToast(t('pages.server.firewall.toast.exported', {}), 'success');
  };

  const applyImportedRules = (imported: Rule[]) =>
    replace(imported.map((rule) => ({ id: `rule-imported-${uuidv4()}`, rule })));

  const resolvePendingImport = (apply: boolean) => {
    const pending = pendingImport.current;

    pendingImport.current = null;
    setConfirmingImport(false);

    if (!pending) return;

    if (apply) {
      applyImportedRules(pending.rules);
      pending.resolve();
    } else {
      pending.reject(new Error(t('pages.server.firewall.toast.importCancelled', {})));
    }
  };

  const { isDragging, openFilePicker, fileInput } = useResourceImport({
    schema: serverFirewallEditSchema,
    create: async (data) => {
      if (data.rules.length > maxRuleCount) {
        throw new Error(ruleLimitReached);
      }
      if (data.rules.some((rule) => rule.sources.length > maxSourceCount)) {
        throw new Error(t('pages.server.firewall.form.tooManySources', { max: maxSourceCount }));
      }

      if (!dirty) {
        applyImportedRules(data.rules);
        return;
      }

      await new Promise<void>((resolve, reject) => {
        pendingImport.current?.reject(new Error(t('pages.server.firewall.toast.importCancelled', {})));

        pendingImport.current = { rules: data.rules, resolve, reject };
        setConfirmingImport(true);
      });
    },
    formatParseError: (error) => t('pages.server.firewall.toast.parseFailed', { error }),
    importedMessage: t('pages.server.firewall.toast.imported', {}),
    enabled: canUpdate,
  });

  return (
    <ResourceView resource={firewall}>
      {(data) => (
        <ServerContentContainer
          title={t('pages.server.firewall.title', {})}
          subtitle={t('pages.server.firewall.subtitle', {})}
          registry={window.extensionContext.extensionRegistry.pages.server.network.firewall.container}
          contentRight={
            <>
              <ResourceExportMenu
                disabled={rules.length === 0}
                menuProps={{ position: 'bottom-start', offset: 4 }}
                onExport={doExport}
              />

              <ServerCan action='firewall.update'>
                <Button variant='default' onClick={openFilePicker}>
                  <FontAwesomeIcon icon={faUpload} className='mr-2' />
                  {t('common.button.import', {})}
                </Button>
                <Button loading={saving} disabled={!dirty} onClick={doSave}>
                  {t('common.button.save', {})}
                </Button>

                {fileInput}
              </ServerCan>
            </>
          }
        >
          <FirewallRuleModal
            opened={creating || editing !== null}
            onClose={() => {
              setCreating(false);
              setEditing(null);
            }}
            rule={editing?.rule}
            onSave={handleSaveRule}
          />

          <ConfirmationModal
            opened={deleting !== null}
            onClose={() => setDeleting(null)}
            title={t('pages.server.firewall.modal.removeRule.title', {})}
            confirm={t('common.button.remove', {})}
            onConfirmed={() => {
              replace(rules.filter((item) => item.id !== deleting?.id));
              setDeleting(null);
            }}
          >
            {t('pages.server.firewall.modal.removeRule.content', {}).md()}
          </ConfirmationModal>

          <ConfirmationModal
            opened={confirmingImport}
            onClose={() => resolvePendingImport(false)}
            title={t('pages.server.firewall.modal.importReplace.title', {})}
            confirm={t('common.button.import', {})}
            onConfirmed={() => resolvePendingImport(true)}
          >
            {t('pages.server.firewall.modal.importReplace.content', {}).md()}
          </ConfirmationModal>

          <ConfirmationModal
            title={t('pages.server.firewall.modal.unsavedChanges.title', {})}
            opened={blocker.state === 'blocked'}
            onClose={() => blocker.reset()}
            onConfirmed={() => blocker.proceed()}
            confirm={t('common.button.leavePage', {})}
          >
            {t('pages.server.firewall.modal.unsavedChanges.content', {}).md()}
          </ConfirmationModal>

          <ImportOverlay visible={isDragging} title={t('pages.server.firewall.dropzone.title', {})} />

          <NetworkSubNavigation>
            <Stack>
              {data.supported === false && (
                <Alert color='red' icon={faExclamationTriangle}>
                  {t('pages.server.firewall.alert.notEnforced', {}).md()}
                </Alert>
              )}

              {data.supported === null && (
                <Alert color='gray' icon={faExclamationTriangle}>
                  {t('pages.server.firewall.alert.unknownEnforcement', {})}
                </Alert>
              )}

              {(dirty || defaultAllow || shadowed.length > 0 || unallocatedPorts.length > 0) && (
                <Alert color='yellow' icon={faExclamationTriangle}>
                  <Stack gap='xs'>
                    {dirty && <span>{t('pages.server.firewall.alert.unsaved', {})}</span>}
                    {defaultAllow && (
                      <Group gap='sm' align='center' wrap='nowrap'>
                        <span className='flex-1'>{t('pages.server.firewall.alert.fallthrough', {}).md()}</span>
                        <ServerCan action='firewall.update'>
                          <ConditionalTooltip enabled={atRuleLimit} label={ruleLimitReached} className='shrink-0'>
                            <Button
                              size='xs'
                              variant='default'
                              disabled={atRuleLimit}
                              leftSection={<FontAwesomeIcon icon={faBan} />}
                              onClick={() => appendRule(denyAllRule)}
                            >
                              {t('pages.server.firewall.button.addDenyAll', {})}
                            </Button>
                          </ConditionalTooltip>
                        </ServerCan>
                      </Group>
                    )}
                    {shadowed.length === 1 && (
                      <span>{t('pages.server.firewall.alert.shadowed', { position: shadowed[0] })}</span>
                    )}
                    {shadowed.length > 1 && (
                      <span>{t('pages.server.firewall.alert.shadowedMany', { positions: shadowed.join(', ') })}</span>
                    )}
                    {unallocatedPorts.length > 0 && (
                      <span>
                        {t('pages.server.firewall.alert.unallocatedPorts', {
                          ports: formatPortRanges(unallocatedPorts).join(', '),
                        }).md()}
                      </span>
                    )}
                  </Stack>
                </Alert>
              )}

              <Alert color='gray'>{t('pages.server.firewall.alert.limitations', {})}</Alert>

              {rules.length === 0 ? (
                <EmptyState
                  icon={faShieldHalved}
                  title={t('pages.server.firewall.empty.title', {})}
                  description={
                    canUpdate
                      ? t('pages.server.firewall.empty.description', {})
                      : t('pages.server.firewall.empty.descriptionReadOnly', {})
                  }
                >
                  <ServerCan action='firewall.update'>
                    <ConditionalTooltip enabled={atRuleLimit} label={ruleLimitReached}>
                      <Button
                        disabled={atRuleLimit}
                        onClick={() => setCreating(true)}
                        leftSection={<FontAwesomeIcon icon={faPlus} />}
                      >
                        {t('pages.server.firewall.button.createFirstRule', {})}
                      </Button>
                    </ConditionalTooltip>
                  </ServerCan>
                </EmptyState>
              ) : (
                <DndContainer
                  items={rules}
                  modifiers={[restrictToVerticalAxis]}
                  callbacks={{ onDragEnd: replace }}
                  renderOverlay={(active) =>
                    active ? (
                      <div style={{ cursor: 'grabbing' }}>
                        <FirewallRuleCard rule={active.rule} position={1} editable />
                      </div>
                    ) : null
                  }
                >
                  {(items) => (
                    <Stack gap='md'>
                      {items.map((item, index) => (
                        <SortableItem
                          key={item.id}
                          id={item.id}
                          disabled={!canUpdate || creating || editing !== null || deleting !== null}
                          renderItem={({ dragHandleProps }) => (
                            <FirewallRuleCard
                              rule={item.rule}
                              position={index + 1}
                              editable={canUpdate}
                              shadowed={shadowed.includes(index + 1)}
                              dragHandleProps={dragHandleProps as unknown as ComponentProps<'button'>}
                              onEdit={() => setEditing(item)}
                              onDuplicate={() => duplicateRule(item.id)}
                              duplicateBlockedReason={atRuleLimit ? ruleLimitReached : undefined}
                              onDelete={() => setDeleting(item)}
                            />
                          )}
                        />
                      ))}
                    </Stack>
                  )}
                </DndContainer>
              )}

              {rules.length > 0 && (
                <ServerCan action='firewall.update'>
                  <Group justify='center'>
                    <ConditionalTooltip enabled={atRuleLimit} label={ruleLimitReached}>
                      <Button
                        disabled={atRuleLimit}
                        onClick={() => setCreating(true)}
                        leftSection={<FontAwesomeIcon icon={faPlus} />}
                      >
                        {t('pages.server.firewall.button.addRule', {})}
                      </Button>
                    </ConditionalTooltip>
                  </Group>
                </ServerCan>
              )}
            </Stack>
          </NetworkSubNavigation>
        </ServerContentContainer>
      )}
    </ResourceView>
  );
}

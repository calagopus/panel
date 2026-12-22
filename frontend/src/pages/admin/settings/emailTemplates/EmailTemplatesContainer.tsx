import { faExclamationTriangle } from '@fortawesome/free-solid-svg-icons';
import { useForm } from '@mantine/form';
import { useQueryClient } from '@tanstack/react-query';
import { zod4Resolver } from 'mantine-form-zod-resolver';
import { useEffect, useState } from 'react';
import { z } from 'zod';
import getEmailTemplate from '@/api/admin/settings/email-templates/getEmailTemplate.ts';
import getEmailTemplates from '@/api/admin/settings/email-templates/getEmailTemplates.ts';
import updateEmailTemplate from '@/api/admin/settings/email-templates/updateEmailTemplate.ts';
import getEmailVariables from '@/api/admin/settings/email-templates/variables/getEmailVariables.ts';
import { httpErrorToHuman } from '@/api/axios.ts';
import Button from '@/elements/buttons/Button.tsx';
import { AdminCan } from '@/elements/Can.tsx';
import AdminSubContentContainer from '@/elements/containers/AdminSubContentContainer.tsx';
import MonacoEditor from '@/elements/editors/MonacoEditor.tsx';
import Alert from '@/elements/feedback/Alert.tsx';
import ErrorState from '@/elements/feedback/ErrorState.tsx';
import Spinner from '@/elements/feedback/Spinner.tsx';
import Switch from '@/elements/input/Switch.tsx';
import TextInput from '@/elements/input/TextInput.tsx';
import Divider from '@/elements/layout/Divider.tsx';
import Group from '@/elements/layout/Group.tsx';
import Paper from '@/elements/layout/Paper.tsx';
import SegmentedControl from '@/elements/layout/SegmentedControl.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import ConfirmationModal from '@/elements/modals/ConfirmationModal.tsx';
import NavLink from '@/elements/navigation/NavLink.tsx';
import Anchor from '@/elements/typography/Anchor.tsx';
import Code from '@/elements/typography/Code.tsx';
import Text from '@/elements/typography/Text.tsx';
import { queryKeys } from '@/lib/queryKeys.ts';
import { liveValidation } from '@/plugins/form/liveValidation.ts';
import { useUnsavedChanges } from '@/plugins/form/useFormDraft.ts';
import { useResource } from '@/plugins/resource/useResource.ts';
import { useAuth } from '@/providers/AuthProvider.tsx';
import { useToast } from '@/providers/ToastProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useAdminStore } from '@/stores/admin.tsx';
import EmailTemplatePreview from './EmailTemplatePreview.tsx';
import EmailVariablesSection from './EmailVariablesSection.tsx';

const templateFormSchema = z.object({
  subject: z.string().min(1).max(255),
  enabled: z.boolean(),
});

export default function EmailTemplatesContainer() {
  const { addToast } = useToast();
  const { t, tReact } = useTranslations();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const emailTwoFactorEnabled = useAdminStore((state) => state.app.emailTwoFactorEnabled);
  const emailVerificationRequired = useAdminStore((state) => state.app.emailVerificationRequired);

  const [selectedIdentifier, setSelectedIdentifier] = useState<string | null>(null);
  const [editorContent, setEditorContent] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [pendingSelection, setPendingSelection] = useState<{ identifier: string | null } | null>(null);
  const [view, setView] = useState<'editor' | 'preview'>('editor');

  const form = useForm<z.infer<typeof templateFormSchema>>({
    initialValues: { subject: '', enabled: true },
    ...liveValidation,
    validate: zod4Resolver(templateFormSchema),
  });

  const {
    data: templates,
    loading: templatesLoading,
    error: templatesError,
    refetch: refetchTemplates,
  } = useResource({
    queryKey: queryKeys.admin.emailTemplates.all(),
    queryFn: getEmailTemplates,
  });

  const {
    data: template,
    loading: templateLoading,
    error: templateError,
    refetch: refetchTemplate,
  } = useResource({
    queryKey: queryKeys.admin.emailTemplates.detail(selectedIdentifier!),
    queryFn: () => getEmailTemplate(selectedIdentifier!),
    enabled: selectedIdentifier !== null,
  });

  const { data: templateVariables } = useResource({
    queryKey: queryKeys.admin.emailTemplates.variables(selectedIdentifier),
    queryFn: () => getEmailVariables(selectedIdentifier),
    enabled: selectedIdentifier !== null,
  });

  const { data: globalVariables } = useResource({
    queryKey: queryKeys.admin.emailTemplates.variables(null),
    queryFn: () => getEmailVariables(null),
    enabled: selectedIdentifier !== null,
  });

  const variableNames = [
    ...new Set([...(templateVariables ?? []), ...(globalVariables ?? [])].map((variable) => `vars.${variable.name}`)),
  ];

  useEffect(() => {
    if (!template) return;

    const values = {
      subject: template.subject ?? template.defaultSubject,
      enabled: template.enabled,
    };

    form.setValues(values);
    form.resetDirty(values);
    setEditorContent(null);
  }, [template]);

  const savedContent = template ? (template.content ?? template.defaultContent) : '';
  const effectiveContent = template ? (editorContent ?? savedContent) : '';
  const isContentDirty = template !== undefined && editorContent !== null && editorContent !== savedContent;
  const isDirty = isContentDirty || form.isDirty();

  const isRootAdmin = !!user?.admin;
  const templateLocked = !isRootAdmin && !!template?.carriesCredentials;

  const doSelect = (identifier: string | null) => {
    form.resetDirty();
    setEditorContent(null);
    setSelectedIdentifier(identifier);
    setPendingSelection(null);
  };

  const handleSelect = (identifier: string | null) => {
    if (identifier === selectedIdentifier) return;

    if (isDirty) {
      setPendingSelection({ identifier });
      return;
    }
    doSelect(identifier);
  };

  const dependentFeature =
    selectedIdentifier === 'two_factor_code' && emailTwoFactorEnabled
      ? t('pages.admin.settings.tabs.mailTemplates.page.alert.disabledTwoFactor', {})
      : selectedIdentifier === 'email_verification' && emailVerificationRequired
        ? t('pages.admin.settings.tabs.mailTemplates.page.alert.disabledVerification', {})
        : null;

  const blocker = useUnsavedChanges('mailTemplates', isDirty);

  const doSave = () => {
    if (!selectedIdentifier || !template) return;

    setSaving(true);

    const payload: { content?: string | null; subject?: string | null; enabled?: boolean } = {
      enabled: form.values.enabled,
    };
    if (form.isDirty('subject')) {
      payload.subject = form.values.subject === template.defaultSubject ? null : form.values.subject;
    }
    if (isContentDirty) payload.content = editorContent;

    updateEmailTemplate(selectedIdentifier, payload)
      .then(() => {
        queryClient.invalidateQueries({ queryKey: queryKeys.admin.emailTemplates.detail(selectedIdentifier!) });
        addToast(t('pages.admin.settings.tabs.mailTemplates.page.toast.saved', {}), 'success');
      })
      .catch((err) => addToast(httpErrorToHuman(err), 'error'))
      .finally(() => setSaving(false));
  };

  const doReset = () => {
    if (!selectedIdentifier || !template) return;

    setConfirmReset(false);
    setSaving(true);
    updateEmailTemplate(selectedIdentifier, {
      content: null,
      subject: null,
      enabled: template.defaultEnabled,
    })
      .then(() => {
        queryClient.invalidateQueries({ queryKey: queryKeys.admin.emailTemplates.detail(selectedIdentifier!) });
        setEditorContent(null);
        addToast(t('pages.admin.settings.tabs.mailTemplates.page.toast.reset', {}), 'success');
      })
      .catch((err) => addToast(httpErrorToHuman(err), 'error'))
      .finally(() => setSaving(false));
  };

  const sidebar = (
    <Paper withBorder radius='md' className='flex! flex-col overflow-hidden shrink-0 md:w-72 w-full md:self-start'>
      <div className='px-3 py-2.5 bg-(--mantine-color-default)'>
        <Text size='xs' fw={600} c='dimmed' tt='uppercase' style={{ letterSpacing: '0.05em' }}>
          {t('pages.admin.settings.tabs.mailTemplates.page.sidebar.templates', {})}
        </Text>
      </div>
      <Divider />
      <Stack gap={0} p='xs'>
        <NavLink
          label={t('pages.admin.settings.tabs.mailTemplates.page.sidebar.globalVariables', {})}
          active={selectedIdentifier === null}
          onClick={() => handleSelect(null)}
          styles={{ label: { fontSize: 'var(--mantine-font-size-sm)' } }}
        />
      </Stack>
      <Divider />
      <Stack gap={0} p='xs'>
        {!templates &&
          (templatesError && !templatesLoading ? (
            <ErrorState error={httpErrorToHuman(templatesError)} onRetry={refetchTemplates} />
          ) : (
            <Spinner.Centered />
          ))}
        {templates?.map((tpl) => (
          <NavLink
            key={tpl.identifier}
            label={tpl.identifier}
            active={selectedIdentifier === tpl.identifier}
            onClick={() => handleSelect(tpl.identifier)}
            styles={{
              label: {
                fontSize: 'var(--mantine-font-size-sm)',
                fontFamily: 'var(--mantine-font-family-monospace)',
              },
            }}
          />
        ))}
      </Stack>

      {template && (
        <>
          <Divider />
          <div className='px-3 py-2.5 bg-(--mantine-color-default)'>
            <Text size='xs' fw={600} c='dimmed' tt='uppercase' style={{ letterSpacing: '0.05em' }}>
              {t('pages.admin.settings.tabs.mailTemplates.page.sidebar.availableVariables', {})}
            </Text>
          </div>
          <Divider />
          <Stack gap={2} p='xs'>
            {[...template.availableVariables, ...variableNames].map((variable) => (
              <Text
                key={variable}
                size='xs'
                px='xs'
                py={2}
                style={{ fontFamily: 'var(--mantine-font-family-monospace)' }}
              >
                {`{{ ${variable} }}`}
              </Text>
            ))}
          </Stack>
        </>
      )}
    </Paper>
  );

  return (
    <AdminSubContentContainer title={t('pages.admin.settings.tabs.mailTemplates.page.title', {})} titleOrder={2}>
      <ConfirmationModal
        title={t('common.modal.unsavedChanges.title', {})}
        opened={blocker.state === 'blocked'}
        onClose={() => blocker.reset()}
        onConfirmed={() => blocker.proceed()}
        confirm={t('common.button.leavePage', {})}
      >
        {t('common.modal.unsavedChanges.content', {}).md()}
      </ConfirmationModal>
      <ConfirmationModal
        title={t('common.modal.unsavedChanges.title', {})}
        opened={pendingSelection !== null}
        onClose={() => setPendingSelection(null)}
        onConfirmed={() => {
          if (pendingSelection) doSelect(pendingSelection.identifier);
        }}
        confirm={t('common.button.discard', {})}
      >
        {t('pages.admin.settings.tabs.mailTemplates.page.modal.discard.content', {
          identifier: selectedIdentifier ?? '',
        }).md()}
      </ConfirmationModal>
      <ConfirmationModal
        title={t('pages.admin.settings.tabs.mailTemplates.page.modal.reset.title', {})}
        opened={confirmReset}
        onClose={() => setConfirmReset(false)}
        onConfirmed={doReset}
        confirm={t('common.button.reset', {})}
      >
        {tReact('pages.admin.settings.tabs.mailTemplates.page.modal.reset.content', {
          identifier: selectedIdentifier ?? '',
        })}
      </ConfirmationModal>

      <Alert>
        <Text size='sm'>
          {t('pages.admin.settings.tabs.mailTemplates.page.alert.syntaxBefore', {})}
          &nbsp;
          <Anchor href='https://github.com/mitsuhiko/minijinja' target='_blank' rel='noopener noreferrer' size='sm'>
            {t('pages.admin.settings.tabs.mailTemplates.page.alert.syntaxLink', {})}
          </Anchor>
          &nbsp;
          {t('pages.admin.settings.tabs.mailTemplates.page.alert.syntaxMiddle', {})} <Code>{'{{ variable }}'}</Code>{' '}
          {t('pages.admin.settings.tabs.mailTemplates.page.alert.syntaxAnd', {})} <Code>{'{% if %}'}</Code>{' '}
          {t('pages.admin.settings.tabs.mailTemplates.page.alert.syntaxOr', {})} <Code>{'{% for %}'}</Code>{' '}
          {t('pages.admin.settings.tabs.mailTemplates.page.alert.syntaxAfter', {})}{' '}
          {t('pages.admin.settings.tabs.mailTemplates.page.alert.variablesBefore', {})} <Code>{'{{ vars.name }}'}</Code>{' '}
          {t('pages.admin.settings.tabs.mailTemplates.page.alert.variablesAfter', {})}
        </Text>
      </Alert>

      <div className='mt-4 flex flex-col md:flex-row md:flex-wrap lg:flex-nowrap gap-4'>
        {sidebar}

        {selectedIdentifier === null ? (
          <EmailVariablesSection templateIdentifier={null} locked={!isRootAdmin} className='flex-1 min-w-0' />
        ) : (
          <>
            <Paper withBorder radius='md' className='flex! flex-col flex-1 min-w-0 overflow-hidden'>
              {!template ? (
                <div className='flex items-center justify-center h-64'>
                  {templateError && !templateLoading ? (
                    <ErrorState error={httpErrorToHuman(templateError)} onRetry={refetchTemplate} />
                  ) : (
                    <Spinner />
                  )}
                </div>
              ) : (
                <>
                  <div className='px-4 py-2.5 bg-(--mantine-color-default) shrink-0'>
                    <Group justify='space-between'>
                      <Group gap='xs'>
                        <Text size='sm' fw={500} style={{ fontFamily: 'var(--mantine-font-family-monospace)' }}>
                          {selectedIdentifier}
                        </Text>
                        <AdminCan action={['settings.read', 'email-templates.update']}>
                          <SegmentedControl
                            size='xs'
                            value={view}
                            onChange={(value) => setView(value as 'editor' | 'preview')}
                            data={[
                              {
                                value: 'editor',
                                label: t('pages.admin.settings.tabs.mailTemplates.page.preview.editor', {}),
                              },
                              {
                                value: 'preview',
                                label: t('pages.admin.settings.tabs.mailTemplates.page.preview.preview', {}),
                              },
                            ]}
                          />
                        </AdminCan>
                      </Group>
                      <Group gap='xs'>
                        <AdminCan action={['settings.read', 'email-templates.update']}>
                          <Button
                            size='xs'
                            variant='subtle'
                            onClick={() => setConfirmReset(true)}
                            disabled={saving || templateLocked}
                          >
                            {t('common.tooltip.resetToDefault', {})}
                          </Button>
                        </AdminCan>
                        <AdminCan action={['settings.read', 'email-templates.update']} cantSave>
                          <Button
                            size='xs'
                            loading={saving}
                            disabled={templateLocked || !isDirty || !form.isValid() || effectiveContent === ''}
                            onClick={doSave}
                          >
                            {t('common.button.save', {})}
                          </Button>
                        </AdminCan>
                      </Group>
                    </Group>
                  </div>
                  <Divider />
                  <Stack gap='md' p='md'>
                    {templateLocked && (
                      <Alert>{t('pages.admin.settings.tabs.mailTemplates.page.alert.credentialsLocked', {})}</Alert>
                    )}
                    <Group align='flex-start'>
                      <TextInput
                        label={t('pages.admin.settings.tabs.mailTemplates.page.form.subject', {})}
                        className='flex-1'
                        required
                        key={form.key('subject')}
                        {...form.getInputProps('subject')}
                      />
                      <Switch
                        label={t('common.form.enabled', {})}
                        mt='xl'
                        key={form.key('enabled')}
                        {...form.getInputProps('enabled', { type: 'checkbox' })}
                      />
                    </Group>
                    {!form.values.enabled && dependentFeature && (
                      <Alert color='yellow' icon={faExclamationTriangle}>
                        {dependentFeature}
                      </Alert>
                    )}
                  </Stack>

                  <Divider />

                  {view === 'preview' ? (
                    template.previewable ? (
                      <EmailTemplatePreview
                        identifier={selectedIdentifier}
                        subject={form.values.subject}
                        content={effectiveContent}
                        enabled={form.values.enabled}
                        variables={[...(globalVariables ?? []), ...(templateVariables ?? [])]}
                      />
                    ) : (
                      <Stack p='md'>
                        <Alert>{t('pages.admin.settings.tabs.mailTemplates.page.preview.unavailable', {})}</Alert>
                      </Stack>
                    )
                  ) : (
                    <div className='relative flex-1 min-h-[60vh]'>
                      <div className='absolute inset-0'>
                        <MonacoEditor
                          height='100%'
                          language='html'
                          value={effectiveContent}
                          options={{
                            automaticLayout: true,
                            stickyScroll: { enabled: false },
                            minimap: { enabled: false },
                            codeLens: false,
                            scrollBeyondLastLine: false,
                            smoothScrolling: false,
                            inertialScroll: true,
                            wordWrap: 'on',
                          }}
                          onChange={(value) => setEditorContent(value ?? '')}
                        />
                      </div>
                    </div>
                  )}
                </>
              )}
            </Paper>

            <div className='shrink-0 lg:w-104 w-full lg:relative'>
              <EmailVariablesSection
                templateIdentifier={selectedIdentifier}
                locked={templateLocked}
                className='lg:absolute lg:inset-0'
              />
            </div>
          </>
        )}
      </div>
    </AdminSubContentContainer>
  );
}

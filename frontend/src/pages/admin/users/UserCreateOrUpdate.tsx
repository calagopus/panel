import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { z } from 'zod';
import getRoles from '@/api/admin/roles/getRoles.ts';
import getEmailTemplate from '@/api/admin/settings/email-templates/getEmailTemplate.ts';
import getSettings from '@/api/admin/settings/getSettings.ts';
import createUser from '@/api/admin/users/createUser.ts';
import deleteUser from '@/api/admin/users/deleteUser.ts';
import disableUserTwoFactor from '@/api/admin/users/disableUserTwoFactor.ts';
import sendPasswordResetEmail from '@/api/admin/users/email/sendPasswordResetEmail.ts';
import verifyUserEmail from '@/api/admin/users/email/verifyUserEmail.ts';
import updateUser from '@/api/admin/users/updateUser.ts';
import { httpErrorToHuman } from '@/api/axios.ts';
import Button from '@/elements/buttons/Button.tsx';
import { AdminCan, CantSaveTooltip } from '@/elements/Can.tsx';
import AdminContentContainer from '@/elements/containers/AdminContentContainer.tsx';
import { FormEngine, useFormEngine } from '@/elements/form-engine/index.ts';
import Group from '@/elements/layout/Group.tsx';
import ConfirmationModal from '@/elements/modals/ConfirmationModal.tsx';
import ConditionalTooltip from '@/elements/overlays/ConditionalTooltip.tsx';
import { queryKeys } from '@/lib/queryKeys.ts';
import { adminFullUserSchema, adminUserCreateSchema, adminUserUpdateSchema } from '@/lib/schemas/admin/users.ts';
import { roleSchema } from '@/lib/schemas/user.ts';
import { useFormDraft } from '@/plugins/form/useFormDraft.ts';
import { useHydrateForm } from '@/plugins/form/useHydrateForm.ts';
import { useInfiniteSearchableResource } from '@/plugins/resource/useInfiniteSearchableResource.ts';
import { useResource } from '@/plugins/resource/useResource.ts';
import { useResourceForm } from '@/plugins/resource/useResourceForm.ts';
import { useAdminCan } from '@/plugins/usePermissions.ts';
import { useAuth } from '@/providers/AuthProvider.tsx';
import { useToast } from '@/providers/ToastProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useGlobalStore } from '@/stores/global.ts';
import { userEmptyFormValues, userToFormValues, useUserFormFields } from './userFormValues.tsx';

type UserFormValues = z.infer<typeof adminUserUpdateSchema>;

export default function UserCreateOrUpdate({ contextUser }: { contextUser?: z.infer<typeof adminFullUserSchema> }) {
  const { user, doImpersonate } = useAuth();
  const settings = useGlobalStore((state) => state.settings);
  const languages = useGlobalStore((state) => state.languages);
  const { addToast } = useToast();
  const { t } = useTranslations();
  const queryClient = useQueryClient();
  const canReadRoles = useAdminCan('roles.read');
  const canReadSettings = useAdminCan('settings.read');
  const canReadEmailTemplates = useAdminCan('email-templates.read');
  const isRootAdmin = !!user?.admin;
  const editingOtherUser = !!contextUser && contextUser.uuid !== user?.uuid;

  const [openModal, setOpenModal] = useState<
    'grant_admin' | 'delete' | 'disable_two_factor' | 'send_password_reset_email' | 'verify_email' | null
  >(null);
  const [confirmStay, setConfirmStay] = useState(false);
  const [impersonateLoading, setImpersonateLoading] = useState(false);

  const form = useFormEngine<UserFormValues>('admin.users.createOrUpdate', {
    schema: contextUser ? adminUserUpdateSchema.unwrap() : adminUserCreateSchema.unwrap(),
    initialValues: { ...userEmptyFormValues, language: settings.app.language },
  });

  const { loading, doCreateOrUpdate, doDelete } = useResourceForm<UserFormValues, z.infer<typeof adminFullUserSchema>>({
    form,
    createFn: () => createUser(form.getTransformedValues()),
    updateFn: contextUser
      ? () => {
          const values = form.getTransformedValues();

          return updateUser(contextUser.uuid, { ...values, signOut: !!values.password && values.signOut });
        }
      : undefined,
    deleteFn: contextUser
      ? () =>
          deleteUser(contextUser.uuid).then(() => {
            form.resetDirty();
            syncDraft();
          })
      : undefined,
    doUpdate: !!contextUser,
    basePath: '/admin/users',
    resourceName: t('pages.admin.users.resourceName', {}),
  });

  useHydrateForm(form, contextUser, userToFormValues);
  const syncDraft = useFormDraft(form, 'general');

  const doSave = (stay: boolean) => {
    if (!contextUser?.admin && form.getValues().admin) {
      setConfirmStay(stay);
      setOpenModal('grant_admin');
    } else {
      doCreateOrUpdate(stay, queryKeys.admin.users.all());
    }
  };

  const roles = useInfiniteSearchableResource<z.infer<typeof roleSchema>>({
    queryKey: queryKeys.admin.roles.all(),
    fetcher: (page, search) => getRoles(page, search),
    defaultSearchValue: contextUser?.role?.name,
    canRequest: canReadRoles,
  });

  const { data: adminSettings } = useResource({
    queryKey: queryKeys.admin.settings(),
    queryFn: getSettings,
    enabled: !!contextUser && canReadSettings,
    silent: true,
  });
  const { data: passwordResetTemplate } = useResource({
    queryKey: queryKeys.admin.emailTemplates.detail('password_reset'),
    queryFn: () => getEmailTemplate('password_reset'),
    enabled: !!contextUser && canReadEmailTemplates,
    silent: true,
  });
  const passwordResetUnavailableReason = !settings.app.passwordLoginEnabled
    ? t('pages.admin.users.tabs.general.page.tooltip.passwordResetPasswordLoginDisabled', {})
    : adminSettings?.mailMode.type === 'none'
      ? t('pages.admin.users.tabs.general.page.tooltip.passwordResetNoMail', {})
      : passwordResetTemplate?.enabled === false
        ? t('pages.admin.users.tabs.general.page.tooltip.passwordResetTemplateDisabled', {})
        : null;

  const doDisableTwoFactor = async () => {
    if (!contextUser) {
      return;
    }

    await disableUserTwoFactor(contextUser.uuid)
      .then(() => {
        addToast(t('pages.admin.users.tabs.general.page.modal.disableTwoFactor.toast.disabled', {}), 'success');
        queryClient.invalidateQueries({ queryKey: queryKeys.admin.users.all() });

        setOpenModal(null);
      })
      .catch((msg) => {
        addToast(httpErrorToHuman(msg), 'error');
      });
  };

  const doSendPasswordResetEmail = async () => {
    if (!contextUser) {
      return;
    }

    await sendPasswordResetEmail(contextUser.uuid)
      .then(() => {
        addToast(t('pages.admin.users.tabs.general.page.modal.sendPasswordResetEmail.toast.sent', {}), 'success');

        setOpenModal(null);
      })
      .catch((msg) => {
        addToast(httpErrorToHuman(msg), 'error');
      });
  };

  const doVerifyEmail = async () => {
    if (!contextUser) {
      return;
    }

    await verifyUserEmail(contextUser.uuid)
      .then(() => {
        addToast(t('pages.admin.users.tabs.general.page.modal.verifyEmail.toast.verified', {}), 'success');
        queryClient.invalidateQueries({ queryKey: queryKeys.admin.users.all() });

        setOpenModal(null);
      })
      .catch((msg) => {
        addToast(httpErrorToHuman(msg), 'error');
      });
  };

  const fields = useUserFormFields({
    isRootAdmin,
    editingOtherUser,
    isUpdate: !!contextUser,
    languages,
    roles,
    canReadRoles,
  });

  return (
    <AdminContentContainer
      title={t(
        contextUser
          ? 'pages.admin.users.tabs.general.page.titleUpdate'
          : 'pages.admin.users.tabs.general.page.titleCreate',
        {},
      )}
      fullscreen={!!contextUser}
      titleOrder={2}
    >
      <ConfirmationModal
        opened={openModal === 'grant_admin'}
        onClose={() => setOpenModal(null)}
        title={t('pages.admin.users.tabs.general.page.modal.grantAdmin.title', {})}
        confirm={t(contextUser ? 'common.button.save' : 'common.button.create', {})}
        onConfirmed={() => {
          doCreateOrUpdate(confirmStay, queryKeys.admin.users.all());
          setOpenModal(null);
        }}
      >
        {t('pages.admin.users.tabs.general.page.modal.grantAdmin.content', {
          username: form.getValues().username,
        }).md()}
      </ConfirmationModal>
      <ConfirmationModal
        opened={openModal === 'delete'}
        onClose={() => setOpenModal(null)}
        title={t('pages.admin.users.tabs.general.page.modal.delete.title', {})}
        confirm={t('common.button.delete', {})}
        onConfirmed={doDelete}
      >
        {t('common.modal.delete.content', { name: form.getValues().username }).md()}
      </ConfirmationModal>
      <ConfirmationModal
        opened={openModal === 'disable_two_factor'}
        onClose={() => setOpenModal(null)}
        title={t('pages.admin.users.tabs.general.page.modal.disableTwoFactor.title', {})}
        confirm={t('common.button.disable', {})}
        onConfirmed={doDisableTwoFactor}
      >
        {t('pages.admin.users.tabs.general.page.modal.disableTwoFactor.content', {
          username: form.getValues().username,
        }).md()}
      </ConfirmationModal>
      <ConfirmationModal
        opened={openModal === 'send_password_reset_email'}
        onClose={() => setOpenModal(null)}
        title={t('pages.admin.users.tabs.general.page.modal.sendPasswordResetEmail.title', {})}
        confirm={t('common.button.send', {})}
        onConfirmed={doSendPasswordResetEmail}
      >
        {t('pages.admin.users.tabs.general.page.modal.sendPasswordResetEmail.content', {
          email: form.getValues().email,
        }).md()}
      </ConfirmationModal>

      <ConfirmationModal
        opened={openModal === 'verify_email'}
        onClose={() => setOpenModal(null)}
        title={t('pages.admin.users.tabs.general.page.modal.verifyEmail.title', {})}
        confirm={t('common.button.verify', {})}
        onConfirmed={doVerifyEmail}
      >
        {t('pages.admin.users.tabs.general.page.modal.verifyEmail.content', {
          email: form.getValues().email,
        }).md()}
      </ConfirmationModal>

      <form onSubmit={form.onSubmit(() => doSave(false))}>
        <FormEngine form={form} fields={fields} />

        <Group mt='md'>
          {!isRootAdmin && contextUser?.admin ? (
            <CantSaveTooltip />
          ) : (
            <AdminCan action={contextUser ? 'users.update' : 'users.create'} cantSave>
              <Button type='submit' disabled={!form.isValid()} loading={loading}>
                {t('common.button.save', {})}
              </Button>
              {!contextUser && (
                <Button onClick={() => doSave(true)} disabled={!form.isValid()} loading={loading}>
                  {t('common.button.saveAndStay', {})}
                </Button>
              )}
            </AdminCan>
          )}
          {contextUser && (
            <>
              <AdminCan action='users.disable-two-factor'>
                <Button
                  color='red'
                  variant='outline'
                  onClick={() => setOpenModal('disable_two_factor')}
                  loading={loading}
                  disabled={!contextUser.totpEnabled && !contextUser.emailTwoFactorEnabled}
                >
                  {t('common.button.disableTwoFactor', {})}
                </Button>
              </AdminCan>
              <AdminCan action='users.email'>
                <ConditionalTooltip enabled={!!passwordResetUnavailableReason} label={passwordResetUnavailableReason}>
                  <Button
                    color='blue'
                    variant='outline'
                    onClick={() => setOpenModal('send_password_reset_email')}
                    loading={loading}
                    disabled={!!passwordResetUnavailableReason}
                  >
                    {t('pages.admin.users.tabs.general.page.button.sendPasswordResetEmail', {})}
                  </Button>
                </ConditionalTooltip>
              </AdminCan>
              <AdminCan action='users.email'>
                <Button
                  color='blue'
                  variant='outline'
                  onClick={() => setOpenModal('verify_email')}
                  loading={loading}
                  disabled={contextUser.emailVerified}
                >
                  {t('pages.admin.users.tabs.general.page.button.verifyEmail', {})}
                </Button>
              </AdminCan>
              <AdminCan action='users.impersonate'>
                <ConditionalTooltip
                  enabled={user?.uuid === contextUser.uuid}
                  label={t('pages.admin.users.tabs.general.page.tooltip.cannotImpersonateSelf', {})}
                >
                  <Button
                    variant='outline'
                    onClick={() => {
                      setImpersonateLoading(true);
                      doImpersonate(contextUser).finally(() => setImpersonateLoading(false));
                    }}
                    disabled={user?.uuid === contextUser.uuid}
                    loading={loading || impersonateLoading}
                  >
                    {t('pages.admin.users.tabs.general.page.button.impersonate', {})}
                  </Button>
                </ConditionalTooltip>
              </AdminCan>
              <AdminCan action='users.delete' cantDelete>
                <Button color='red' onClick={() => setOpenModal('delete')} loading={loading}>
                  {t('common.button.delete', {})}
                </Button>
              </AdminCan>
            </>
          )}
        </Group>
      </form>
    </AdminContentContainer>
  );
}

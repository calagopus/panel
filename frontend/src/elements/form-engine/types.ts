import type { IconDefinition } from '@fortawesome/fontawesome-svg-core';
import type { ZodType } from 'zod';
import {
  AutocompleteProps,
  CheckboxProps,
  ColorInputProps,
  MultiSelectProps,
  NumberInputProps,
  SelectProps,
  SwitchProps,
  TextareaProps,
  TextInputProps,
} from '@mantine/core';
import { DateTimePickerProps } from '@mantine/dates';
import { UseFormReturnType } from '@mantine/form';
import { ReactNode } from 'react';
import type { IconLike } from '@/elements/data-display/Icon.tsx';
import type { MultiSelectProps as WrappedMultiSelectProps } from '@/elements/input/MultiSelect.tsx';
import type { PasswordInputProps as WrappedPasswordInputProps } from '@/elements/input/PasswordInput.tsx';
import type { SecretInputKind, SecretInputProps } from '@/elements/input/SecretInput.tsx';
import type { SelectProps as WrappedSelectProps } from '@/elements/input/Select.tsx';
import { LazyString } from '@/lib/lazy.ts';

export { resolveString } from '@/lib/lazy.ts';
export type { LazyString };

export type ZodFieldShape = Record<string, ZodType>;

export interface FieldOption {
  value: string;
  label: LazyString;
  disabled?: boolean;
}

export type ColSpan = 'full' | 1;

interface BaseFieldDef<T extends Record<string, unknown>> {
  name: string;
  label: LazyString;
  description?: LazyString;
  tooltip?: ReactNode;
  required?: boolean;
  advanced?: boolean;
  colSpan?: ColSpan;
  when?: (values: T) => boolean;
}

export interface TextFieldDef<T extends Record<string, unknown>> extends BaseFieldDef<T> {
  type: 'text';
  props?: Partial<TextInputProps>;
  icon?: {
    name: keyof T & string;
    label: LazyString;
    fallback?: IconDefinition;
  };
}

export interface PasswordFieldDef<T extends Record<string, unknown>> extends BaseFieldDef<T> {
  type: 'password';
  props?: Partial<WrappedPasswordInputProps>;
}

export interface SecretFieldDef<T extends Record<string, unknown>> extends BaseFieldDef<T> {
  type: 'secret';
  kind?: SecretInputKind;
  rows?: number;
  stored?: boolean;
  // boolean form field that removes the stored secret when set
  clearName?: string;
  props?: Partial<SecretInputProps>;
}

export interface TextAreaFieldDef<T extends Record<string, unknown>> extends BaseFieldDef<T> {
  type: 'textarea';
  rows?: number;
  props?: Partial<TextareaProps>;
}

export interface NumberFieldDef<T extends Record<string, unknown>> extends BaseFieldDef<T> {
  type: 'number';
  props?: Partial<NumberInputProps>;
}

export interface SwitchFieldDef<T extends Record<string, unknown>> extends BaseFieldDef<T> {
  type: 'switch';
  props?: Partial<SwitchProps>;
}

export interface CheckboxFieldDef<T extends Record<string, unknown>> extends BaseFieldDef<T> {
  type: 'checkbox';
  props?: Partial<CheckboxProps>;
}

export interface SelectFieldDef<T extends Record<string, unknown>> extends BaseFieldDef<T> {
  type: 'select';
  options: FieldOption[];
  props?: Partial<WrappedSelectProps>;
}

export interface MultiSelectFieldDef<T extends Record<string, unknown>> extends BaseFieldDef<T> {
  type: 'multiselect';
  options: FieldOption[];
  props?: Partial<WrappedMultiSelectProps>;
}

export interface MultiSelectGroupFieldDef<T extends Record<string, unknown>> extends BaseFieldDef<T> {
  type: 'multiselectgroup';
  data: { group: LazyString; items: FieldOption[] }[];
  props?: Partial<Omit<MultiSelectProps, 'data' | 'value' | 'onChange'>>;
}

export interface DateFieldDef<T extends Record<string, unknown>> extends BaseFieldDef<T> {
  type: 'date';
  props?: Partial<DateTimePickerProps>;
}

export interface AutocompleteFieldDef<T extends Record<string, unknown>> extends BaseFieldDef<T> {
  type: 'autocomplete';
  options?: string[];
  props?: Partial<AutocompleteProps>;
}

export interface ColorFieldDef<T extends Record<string, unknown>> extends BaseFieldDef<T> {
  type: 'color';
  props?: Partial<ColorInputProps>;
}

export interface TagsFieldDef<T extends Record<string, unknown>> extends BaseFieldDef<T> {
  type: 'tags';
  allowReordering?: boolean;
  placeholder?: LazyString;
  allowDuplicates?: boolean;
}

export interface NumberTagsFieldDef<T extends Record<string, unknown>> extends BaseFieldDef<T> {
  type: 'numberTags';
  allowReordering?: boolean;
  placeholder?: LazyString;
  min?: number;
  max?: number;
}

export interface SizeFieldDef<T extends Record<string, unknown>> extends BaseFieldDef<T> {
  type: 'size';
  mode: 'b' | 'mb' | 'bps';
  min: number;
}

export interface TimezoneFieldDef<T extends Record<string, unknown>> extends BaseFieldDef<T> {
  type: 'timezone';
  props?: Partial<SelectProps>;
}

export interface LocalizedTextFieldDef<T extends Record<string, unknown>> extends BaseFieldDef<T> {
  type: 'localizedtext';
  translationsName: keyof T & string;
  languages: string[];
}

export interface LocalizedTextAreaFieldDef<T extends Record<string, unknown>> extends BaseFieldDef<T> {
  type: 'localizedtextarea';
  translationsName: keyof T & string;
  languages: string[];
  rows?: number;
}

export interface DividerFieldDef<T extends Record<string, unknown>> {
  type: 'divider';
  name: string;
  label?: LazyString;
  switchName?: string;
  switchLabel?: LazyString;
  switchProps?: Partial<SwitchProps>;
  collapsible?: boolean;
  defaultCollapsed?: boolean;
  advanced?: boolean;
  when?: (values: T) => boolean;
}

export interface CustomFieldDef<T extends Record<string, unknown>> {
  type: 'custom';
  name: string;
  label?: LazyString;
  advanced?: boolean;
  colSpan?: ColSpan;
  when?: (values: T) => boolean;
  render: (form: UseFormReturnType<T>) => ReactNode;
}

export type SectionNullableDefault = Record<string, unknown> | (() => Record<string, unknown>);

export interface SectionFieldDef<T extends Record<string, unknown>> {
  type: 'section';
  name: string;
  icon: IconLike;
  title: LazyString;
  nullableDefault?: SectionNullableDefault;
  advanced?: boolean;
  colSpan?: ColSpan;
  when?: (values: T) => boolean;
  render: (form: UseFormReturnType<T>) => ReactNode;
}

export type FieldDef<T extends Record<string, unknown> = Record<string, unknown>> =
  | TextFieldDef<T>
  | PasswordFieldDef<T>
  | SecretFieldDef<T>
  | TextAreaFieldDef<T>
  | NumberFieldDef<T>
  | SwitchFieldDef<T>
  | CheckboxFieldDef<T>
  | SelectFieldDef<T>
  | MultiSelectFieldDef<T>
  | DateFieldDef<T>
  | AutocompleteFieldDef<T>
  | ColorFieldDef<T>
  | TagsFieldDef<T>
  | NumberTagsFieldDef<T>
  | SizeFieldDef<T>
  | TimezoneFieldDef<T>
  | LocalizedTextFieldDef<T>
  | LocalizedTextAreaFieldDef<T>
  | MultiSelectGroupFieldDef<T>
  | DividerFieldDef<T>
  | CustomFieldDef<T>
  | SectionFieldDef<T>;

export type FieldTransform<T extends Record<string, unknown> = Record<string, unknown>> = (
  fields: FieldDef<T>[],
) => FieldDef<T>[];

export interface RegisteredFormIds {
  'admin.roles.createOrUpdate': true;
  'admin.nests.createOrUpdate': true;
  'admin.nests.eggs.installationScript': true;
  'admin.nests.eggs.variables': true;
  'admin.oAuthProviders.createOrUpdate': true;
  'admin.databaseHosts.createOrUpdate': true;
  'admin.databaseHosts.credentialDetails': true;
  'admin.databaseAgentHosts.createOrUpdate': true;
  'admin.databaseAgentTemplates.createOrUpdate': true;
  'admin.nodes.createOrUpdate': true;
  'admin.nodes.locationModal': true;
  'admin.mounts.createOrUpdate': true;
  'admin.devices.createOrUpdate': true;
  'admin.backupConfigurations.createOrUpdate': true;
  'admin.backupConfigurations.pbs': true;
  'admin.backupConfigurations.s3': true;
  'admin.backupConfigurations.restic': true;
  'admin.backupConfigurations.kopia': true;
  'admin.systemBackupPolicies.createOrUpdate': true;
  'admin.servers.create': true;
  'admin.servers.update': true;
  'admin.locations.createOrUpdate': true;
  'admin.eggRepositories.createOrUpdate': true;
  'admin.eggRepositories.credentialPassword': true;
  'admin.eggRepositories.credentialPrivateKey': true;
  'admin.eggConfigurations.createOrUpdate': true;
  'admin.users.createOrUpdate': true;
  'admin.teams.createOrUpdate': true;
  'admin.announcements.createOrUpdate': true;
  'admin.settings.server': true;
  'admin.settings.webauthn': true;
  'admin.settings.application': true;
  'admin.settings.metadata': true;
  'admin.settings.user': true;
  'admin.settings.captcha.hcaptcha': true;
  'admin.settings.captcha.recaptcha': true;
  'admin.settings.captcha.turnstile': true;
  'admin.settings.captcha.friendlyCaptcha': true;
  'admin.settings.captcha.cap': true;
  'admin.settings.email.sendmail': true;
  'admin.settings.email.smtp': true;
  'admin.settings.email.file': true;
  'admin.settings.storage.filesystem': true;
  'admin.settings.storage.s3': true;
}

export type FormId = keyof RegisteredFormIds;

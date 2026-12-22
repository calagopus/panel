import { faCircleQuestion } from '@fortawesome/free-regular-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { UseFormReturnType } from '@mantine/form';
import classNames from 'classnames';
import { ReactNode, useState } from 'react';
import CollapsibleSection from '@/elements/CollapsibleSection.tsx';
import Autocomplete from '@/elements/input/Autocomplete.tsx';
import Checkbox from '@/elements/input/Checkbox.tsx';
import ColorInput from '@/elements/input/ColorInput.tsx';
import DateTimePicker from '@/elements/input/DateTimePicker.tsx';
import IconInput from '@/elements/input/IconInput.tsx';
import LocalizedTextArea from '@/elements/input/LocalizedTextArea.tsx';
import LocalizedTextInput from '@/elements/input/LocalizedTextInput.tsx';
import MultiSelect from '@/elements/input/MultiSelect.tsx';
import MultiSelectGroup from '@/elements/input/MultiSelectGroup.tsx';
import NumberInput from '@/elements/input/NumberInput.tsx';
import PasswordInput from '@/elements/input/PasswordInput.tsx';
import SecretInput from '@/elements/input/SecretInput.tsx';
import Select from '@/elements/input/Select.tsx';
import SizeInput from '@/elements/input/SizeInput.tsx';
import Switch from '@/elements/input/Switch.tsx';
import TagsInput from '@/elements/input/TagsInput.tsx';
import TextArea from '@/elements/input/TextArea.tsx';
import TextInput from '@/elements/input/TextInput.tsx';
import TimezoneInput from '@/elements/input/TimezoneInput.tsx';
import Tooltip from '@/elements/overlays/Tooltip.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { DividerHeader } from './DividerHeader.tsx';
import { FieldDef, FieldOption, NumberTagsFieldDef, resolveString } from './types.ts';

interface Props<T extends Record<string, unknown>> {
  form: UseFormReturnType<T>;
  field: FieldDef<T>;
}

function getByPath(obj: Record<string, unknown>, path: string): unknown {
  return path.split('.').reduce((acc: unknown, key) => {
    if (acc != null && typeof acc === 'object') return (acc as Record<string, unknown>)[key];
    return undefined;
  }, obj);
}

function resolveOptions(options: FieldOption[]) {
  return options.map((o) => ({ value: o.value, label: resolveString(o.label), disabled: o.disabled }));
}

function fieldLabel<T extends Record<string, unknown>>(field: FieldDef<T>): ReactNode {
  const label = 'label' in field ? resolveString(field.label) : undefined;
  if (field.type === 'custom' || field.type === 'divider' || field.type === 'section' || !field.tooltip) return label;

  return (
    <span className='inline-flex items-center gap-1'>
      {label}
      <Tooltip label={field.tooltip} className='inline-block'>
        <FontAwesomeIcon icon={faCircleQuestion} className='text-(--mantine-color-dimmed) cursor-help' size='xs' />
      </Tooltip>
    </span>
  );
}

function NumberTagsField<T extends Record<string, unknown>>({
  form,
  field,
}: {
  form: UseFormReturnType<Record<string, unknown>>;
  field: NumberTagsFieldDef<T>;
}) {
  const { t } = useTranslations();
  const [rejected, setRejected] = useState<string[]>([]);

  const rawValue = getByPath(form.getValues(), field.name);
  const { min = 0, max } = field;
  const isAllowed = (n: number) => Number.isInteger(n) && n >= min && (max === undefined || n <= max);

  const rejectedError =
    rejected.length === 0
      ? undefined
      : max === undefined
        ? t('elements.formEngine.numberTags.invalidMin', { values: rejected.join(', '), min })
        : t('elements.formEngine.numberTags.invalidRange', { values: rejected.join(', '), min, max });

  return (
    <TagsInput
      label={fieldLabel(field)}
      description={resolveString(field.description)}
      withAsterisk={field.required}
      allowReordering={field.allowReordering}
      placeholder={resolveString(field.placeholder)}
      value={Array.isArray(rawValue) ? rawValue.map(String) : []}
      onChange={(tags) => {
        setRejected(tags.filter((tag) => !isAllowed(Number(tag))));
        (form.setFieldValue as (n: string, v: unknown) => void)(
          field.name,
          Array.from(new Set(tags.map(Number).filter(isAllowed))),
        );
      }}
      error={rejectedError ?? (form.errors[field.name] as ReactNode)}
    />
  );
}

export function FormField<T extends Record<string, unknown>>({ form, field }: Props<T>) {
  if (field.when && !field.when(form.values)) return null;

  if (field.type === 'divider') {
    return <DividerHeader form={form} field={field} className='col-span-full' />;
  }

  const colSpanClass = field.colSpan === 'full' ? 'col-span-full' : undefined;
  const f = form as UseFormReturnType<Record<string, unknown>>;

  switch (field.type) {
    case 'text': {
      const input = (
        <TextInput
          label={fieldLabel(field)}
          description={resolveString(field.description)}
          withAsterisk={field.required}
          key={f.key(field.name)}
          {...f.getInputProps(field.name)}
          {...field.props}
          className={classNames(field.icon ? 'flex-1' : colSpanClass, field.props?.className)}
        />
      );

      if (!field.icon) return input;

      const { icon } = field;

      return (
        <div className={classNames(colSpanClass, 'flex items-start gap-2')}>
          <IconInput
            key={f.key(icon.name)}
            label={resolveString(icon.label)}
            value={getByPath(f.getValues(), icon.name) as string | null}
            onChange={(value) => (f.setFieldValue as (n: string, v: unknown) => void)(icon.name, value)}
            fallback={icon.fallback}
            error={f.errors[icon.name]}
          />
          {input}
        </div>
      );
    }

    case 'password':
      return (
        <PasswordInput
          className={colSpanClass}
          label={fieldLabel(field)}
          description={resolveString(field.description)}
          withAsterisk={field.required}
          key={f.key(field.name)}
          {...f.getInputProps(field.name)}
          {...field.props}
        />
      );

    case 'secret': {
      const { clearName } = field;
      const setValue = f.setFieldValue as (n: string, v: unknown) => void;
      const cleared = !!clearName && getByPath(f.getValues(), clearName) === true;
      const { onChange, ...inputProps } = f.getInputProps(field.name);

      return (
        <SecretInput
          className={colSpanClass}
          label={fieldLabel(field)}
          description={resolveString(field.description)}
          withAsterisk={field.required && !field.stored}
          kind={field.kind}
          rows={field.rows}
          stored={field.stored}
          cleared={cleared}
          onClearedChange={clearName ? (next) => setValue(clearName, next) : undefined}
          key={`${f.key(field.name)}:${clearName ? f.key(clearName) : ''}`}
          {...inputProps}
          onChange={(event) => {
            onChange(event);
            // a clear flag left over from a since-dropped stored secret must not discard the new value
            if (cleared && clearName) setValue(clearName, false);
          }}
          {...field.props}
        />
      );
    }

    case 'textarea':
      return (
        <TextArea
          className={colSpanClass}
          label={fieldLabel(field)}
          description={resolveString(field.description)}
          withAsterisk={field.required}
          rows={field.rows}
          key={f.key(field.name)}
          {...f.getInputProps(field.name)}
          {...field.props}
        />
      );

    case 'number':
      return (
        <NumberInput
          className={colSpanClass}
          label={fieldLabel(field)}
          description={resolveString(field.description)}
          withAsterisk={field.required}
          key={f.key(field.name)}
          {...f.getInputProps(field.name)}
          {...field.props}
        />
      );

    case 'switch':
      return (
        <Switch
          className={colSpanClass}
          label={fieldLabel(field)}
          description={resolveString(field.description)}
          key={f.key(field.name)}
          {...f.getInputProps(field.name, { type: 'checkbox' })}
          {...field.props}
        />
      );

    case 'checkbox':
      return (
        <Checkbox
          className={colSpanClass}
          label={fieldLabel(field)}
          description={resolveString(field.description)}
          key={f.key(field.name)}
          {...f.getInputProps(field.name, { type: 'checkbox' })}
          {...field.props}
        />
      );

    case 'select':
      return (
        <Select
          className={colSpanClass}
          label={fieldLabel(field)}
          description={resolveString(field.description)}
          withAsterisk={field.required}
          data={resolveOptions(field.options)}
          key={f.key(field.name)}
          {...f.getInputProps(field.name)}
          {...field.props}
        />
      );

    case 'multiselect':
      return (
        <MultiSelect
          className={colSpanClass}
          label={fieldLabel(field)}
          description={resolveString(field.description)}
          withAsterisk={field.required}
          data={resolveOptions(field.options)}
          key={f.key(field.name)}
          {...f.getInputProps(field.name)}
          {...field.props}
        />
      );

    case 'date':
      return (
        <DateTimePicker
          className={colSpanClass}
          label={fieldLabel(field)}
          description={resolveString(field.description)}
          withAsterisk={field.required}
          key={f.key(field.name)}
          {...f.getInputProps(field.name)}
          {...field.props}
        />
      );

    case 'autocomplete':
      return (
        <Autocomplete
          className={colSpanClass}
          label={fieldLabel(field)}
          description={resolveString(field.description)}
          withAsterisk={field.required}
          data={field.options ?? []}
          key={f.key(field.name)}
          {...f.getInputProps(field.name)}
          {...field.props}
        />
      );

    case 'color':
      return (
        <ColorInput
          className={colSpanClass}
          label={fieldLabel(field)}
          description={resolveString(field.description)}
          withAsterisk={field.required}
          key={f.key(field.name)}
          {...f.getInputProps(field.name)}
          {...field.props}
        />
      );

    case 'tags': {
      const { value, defaultValue, onChange, error } = f.getInputProps(field.name);
      return (
        <div className={colSpanClass}>
          <TagsInput
            label={fieldLabel(field)}
            description={resolveString(field.description)}
            withAsterisk={field.required}
            allowReordering={field.allowReordering}
            placeholder={resolveString(field.placeholder)}
            allowDuplicates={field.allowDuplicates}
            value={(value ?? defaultValue) as string[]}
            onChange={onChange as (tags: string[]) => void}
            error={error as ReactNode}
            key={f.key(field.name)}
          />
        </div>
      );
    }

    case 'numberTags':
      return (
        <div className={colSpanClass}>
          <NumberTagsField form={f} field={field} />
        </div>
      );

    case 'size': {
      const rawValue = getByPath(f.getValues(), field.name);
      return (
        <SizeInput
          className={colSpanClass}
          label={fieldLabel(field)}
          description={resolveString(field.description)}
          withAsterisk={field.required}
          mode={field.mode}
          min={field.min}
          value={typeof rawValue === 'number' ? rawValue : ''}
          error={f.errors[field.name] as ReactNode}
          onChange={(value) => f.setFieldValue(field.name, value)}
        />
      );
    }

    case 'timezone':
      return (
        <TimezoneInput
          className={colSpanClass}
          label={fieldLabel(field)}
          description={resolveString(field.description)}
          withAsterisk={field.required}
          key={f.key(field.name)}
          {...f.getInputProps(field.name)}
          {...field.props}
        />
      );

    case 'localizedtext':
      return (
        <LocalizedTextInput
          className={colSpanClass}
          label={fieldLabel(field)}
          description={resolveString(field.description)}
          withAsterisk={field.required}
          value={f.values[field.name] as string | null}
          setValue={(value) => f.setFieldValue(field.name, value)}
          valueTranslations={f.values[field.translationsName] as Record<string, string>}
          setValueTranslations={(translations) =>
            (f.setFieldValue as (n: string, v: unknown) => void)(field.translationsName, translations)
          }
          languages={field.languages}
          error={f.errors[field.name] as string | undefined}
        />
      );

    case 'localizedtextarea':
      return (
        <LocalizedTextArea
          className={colSpanClass}
          label={fieldLabel(field)}
          description={resolveString(field.description)}
          withAsterisk={field.required}
          value={f.values[field.name] as string | null}
          setValue={(value) => f.setFieldValue(field.name, value)}
          valueTranslations={f.values[field.translationsName] as Record<string, string>}
          setValueTranslations={(translations) =>
            (f.setFieldValue as (n: string, v: unknown) => void)(field.translationsName, translations)
          }
          languages={field.languages}
          rows={field.rows}
          error={f.errors[field.name] as string | undefined}
        />
      );

    case 'multiselectgroup':
      return (
        <MultiSelectGroup
          className={colSpanClass}
          label={fieldLabel(field)}
          description={resolveString(field.description)}
          withAsterisk={field.required}
          data={field.data.map((g) => ({ group: resolveString(g.group), items: resolveOptions(g.items) }))}
          key={f.key(field.name)}
          {...(f.getInputProps(field.name) as {
            value?: string[];
            defaultValue?: string[];
            onChange: (v: string[]) => void;
          })}
          {...field.props}
        />
      );

    case 'custom':
      return <div className={colSpanClass}>{field.render(form)}</div>;

    case 'section': {
      const enabled = field.nullableDefault === undefined || getByPath(f.getValues(), field.name) != null;
      return (
        <div className={colSpanClass}>
          <CollapsibleSection
            icon={field.icon}
            title={resolveString(field.title)}
            enabled={enabled}
            onToggle={(next) => {
              if (field.nullableDefault === undefined) return;
              const value =
                typeof field.nullableDefault === 'function' ? field.nullableDefault() : field.nullableDefault;
              f.setFieldValue(field.name, next ? value : null);
            }}
          >
            {enabled ? field.render(form) : null}
          </CollapsibleSection>
        </div>
      );
    }
  }
}

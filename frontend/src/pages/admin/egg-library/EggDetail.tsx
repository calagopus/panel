import { faEgg } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Card as MantineCard } from '@mantine/core';
import classNames from 'classnames';
import { ReactNode } from 'react';
import CopyOnClick from '@/elements/CopyOnClick.tsx';
import Card from '@/elements/data-display/Card.tsx';
import Divider from '@/elements/layout/Divider.tsx';
import Title from '@/elements/typography/Title.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

export function EggIconTile({ className }: { className?: string }) {
  return (
    <div
      className={classNames(
        'flex shrink-0 items-center justify-center rounded-md bg-(--mantine-color-default-hover) text-(--mantine-color-dimmed)',
        className,
      )}
    >
      <FontAwesomeIcon icon={faEgg} />
    </div>
  );
}

export function EggCard({
  banner,
  name,
  author,
  description,
  badges,
  actions,
  onOpen,
}: {
  banner?: string | null;
  name: string;
  author: string;
  description?: string | null;
  badges: ReactNode;
  actions?: ReactNode;
  onOpen: () => void;
}) {
  return (
    <Card hoverable className='flex h-full flex-col'>
      {banner && (
        <MantineCard.Section mb='md'>
          <img src={banner} alt='' loading='lazy' className='aspect-2/1 w-full object-cover' />
        </MantineCard.Section>
      )}

      <button
        type='button'
        data-egg-open
        aria-label={name}
        onClick={onOpen}
        className='absolute inset-0 cursor-pointer rounded-md outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--mantine-primary-color-filled)'
      />

      <div className='mb-3 flex items-start gap-3'>
        <EggIconTile className='h-8 w-8 text-sm' />
        <div className='min-w-0 flex-1'>
          <h3 className='truncate font-medium leading-tight' title={name}>
            {name}
          </h3>
          <p className='mt-0.5 truncate text-xs text-(--mantine-color-dimmed)'>{author}</p>
        </div>
      </div>

      <p className='mb-3 flex-1 line-clamp-3 text-xs leading-relaxed text-(--mantine-color-dimmed)'>{description}</p>

      <Divider className='mb-3' />

      <div className='flex items-center justify-between gap-2'>
        <div className='flex min-w-0 flex-wrap items-center gap-1.5'>{badges}</div>
        {actions && <div className='relative flex shrink-0 items-center gap-2'>{actions}</div>}
      </div>
    </Card>
  );
}

export function EggDetailBanner({ src, alt }: { src: string; alt: string }) {
  return (
    <div className='relative overflow-hidden border-b border-(--mantine-color-default-border)'>
      <img
        src={src}
        alt=''
        aria-hidden
        className='absolute inset-0 h-full w-full scale-110 object-cover opacity-40 blur-2xl'
      />
      <img src={src} alt={alt} className='relative mx-auto block max-h-52 max-w-full object-contain' />
    </div>
  );
}

export function EggDetailHeader({
  name,
  subtitle,
  withIcon,
  actions,
  children,
}: {
  name: string;
  subtitle: ReactNode;
  withIcon: boolean;
  actions?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className='flex flex-col gap-3'>
      <div className='flex flex-wrap items-start gap-x-4 gap-y-3'>
        {withIcon && <EggIconTile className='h-11 w-11 text-lg' />}
        <div className='min-w-0 flex-1 basis-48'>
          <Title order={3} className='wrap-break-word leading-tight'>
            {name}
          </Title>
          <p className='mt-1 text-sm text-(--mantine-color-dimmed)'>{subtitle}</p>
        </div>
        {actions && <div className='flex shrink-0 items-center gap-2'>{actions}</div>}
      </div>
      {children}
    </div>
  );
}

export function EggDetailColumns({ aside, children }: { aside: ReactNode; children: ReactNode }) {
  return (
    <div className='grid gap-8 xl:grid-cols-[minmax(0,1fr)_24rem]'>
      <aside className='flex min-w-0 flex-col gap-6 xl:order-last'>{aside}</aside>
      <div className='flex min-w-0 flex-col gap-6'>{children}</div>
    </div>
  );
}

export function EggDetailSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h4 className='mb-2 text-xs font-semibold uppercase tracking-wide text-(--mantine-color-dimmed)'>{title}</h4>
      {children}
    </section>
  );
}

export function EggDetailFacts({ facts }: { facts: [string, ReactNode][] }) {
  return (
    <dl className='grid grid-cols-[max-content_minmax(0,1fr)] gap-x-6 gap-y-2 text-sm'>
      {facts.map(([label, value]) => (
        <div key={label} className='contents'>
          <dt className='text-(--mantine-color-dimmed)'>{label}</dt>
          <dd className='min-w-0 wrap-break-word'>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function KeyedCodeList({ title, entries }: { title: string; entries: [string, string][] }) {
  if (entries.length === 0) return null;

  return (
    <EggDetailSection title={title}>
      <div className='overflow-hidden rounded-md border border-(--mantine-color-default-border)'>
        {entries.map(([name, value]) => (
          <div
            key={name}
            className='flex flex-col gap-0.5 border-b border-(--mantine-color-default-border) px-3 py-2 last:border-b-0'
          >
            <span className='text-xs text-(--mantine-color-dimmed)'>{name}</span>
            <CopyOnClick content={value} className='min-w-0 text-left'>
              <code className='block font-mono text-xs break-all hover:text-(--mantine-color-anchor)'>{value}</code>
            </CopyOnClick>
          </div>
        ))}
      </div>
    </EggDetailSection>
  );
}

export function EggDockerImages({ dockerImages }: { dockerImages: Record<string, string> }) {
  const { t } = useTranslations();

  return (
    <KeyedCodeList title={t('pages.admin.eggLibrary.card.dockerImages', {})} entries={Object.entries(dockerImages)} />
  );
}

export function EggStartupCommands({ startupCommands }: { startupCommands: Record<string, string> }) {
  const { t } = useTranslations();

  return (
    <KeyedCodeList
      title={t('pages.admin.eggLibrary.detail.startupCommands', {})}
      entries={Object.entries(startupCommands)}
    />
  );
}

import { useIntersection } from '@mantine/hooks';
import { useEffect } from 'react';
import Button from '@/elements/buttons/Button.tsx';
import { TableData, TableRow } from '@/elements/data-display/Table.tsx';
import Spinner from '@/elements/feedback/Spinner.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useFileManagerApi, useFileManagerStore } from '@/stores/fileManager.ts';

export default function FileInfiniteScrollSentinel({ colSpan }: { colSpan: number }) {
  const { t } = useTranslations();
  const store = useFileManagerApi();
  const hasNextPage = useFileManagerStore((state) => state.hasNextPage);
  const isFetchingNextPage = useFileManagerStore((state) => state.isFetchingNextPage);
  const isFetchNextPageError = useFileManagerStore((state) => state.isFetchNextPageError);
  const { ref, entry } = useIntersection<HTMLTableRowElement>({ threshold: 0, rootMargin: '600px' });

  useEffect(() => {
    if (entry?.isIntersecting && hasNextPage && !isFetchingNextPage && !isFetchNextPageError) {
      store.getState().fetchNextPage();
    }
  }, [entry?.isIntersecting, hasNextPage, isFetchingNextPage, isFetchNextPageError, store]);

  if (!hasNextPage) return null;

  return (
    <TableRow ref={ref}>
      <TableData colSpan={colSpan} className='py-3'>
        <div className='flex items-center justify-center'>
          {isFetchNextPageError ? (
            <Button
              variant='default'
              size='xs'
              loading={isFetchingNextPage}
              onClick={() => store.getState().fetchNextPage()}
            >
              {t('common.button.retry', {})}
            </Button>
          ) : (
            <Spinner size={20} />
          )}
        </div>
      </TableData>
    </TableRow>
  );
}

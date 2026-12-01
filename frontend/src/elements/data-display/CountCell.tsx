import { TableData } from '@/elements/data-display/Table.tsx';
import Spinner from '@/elements/feedback/Spinner.tsx';

interface CountCellProps {
  loaded: boolean;
  loading: boolean;
  value: number | undefined;
}

export default function CountCell({ loaded, loading, value }: CountCellProps) {
  return <TableData>{loaded ? (value ?? 0) : loading && <Spinner size={16} />}</TableData>;
}

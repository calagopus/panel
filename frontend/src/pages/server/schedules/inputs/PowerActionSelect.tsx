import Select from '@/elements/input/Select.tsx';
import { mappingToSelectData, serverPowerActionLabelMapping } from '@/lib/enums.ts';
import { useServerPermissions } from '@/plugins/usePermissions.ts';

interface PowerActionSelectProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
}

export default function PowerActionSelect({ label, value, onChange }: PowerActionSelectProps) {
  const [canStart, canStop, canRestart] = useServerPermissions(['control.start', 'control.stop', 'control.restart']);
  const allowed: Record<string, boolean> = { start: canStart, stop: canStop, restart: canRestart, kill: canStop };

  return (
    <Select
      withAsterisk
      label={label}
      data={mappingToSelectData(serverPowerActionLabelMapping).map((option) => ({
        ...option,
        disabled: !allowed[option.value],
      }))}
      value={value}
      onChange={(next) => next && onChange(next)}
    />
  );
}

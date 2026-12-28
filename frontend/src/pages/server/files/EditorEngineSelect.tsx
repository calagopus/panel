import { useShallow } from 'zustand/react/shallow';
import Select from '@/elements/input/Select.tsx';
import { useFileManager } from '@/providers/FileManagerProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

const ENGINES = [
  { value: 'monaco', label: 'Monaco' },
  { value: 'pierre', label: 'Pierre' },
  { value: 'vscode', label: 'VS Code' },
] as const;

export default function EditorEngineSelect({ className }: { className?: string }) {
  const { t } = useTranslations();
  const { editorEngine, setEditorEngine } = useFileManager(
    useShallow((state) => ({ editorEngine: state.editorEngine, setEditorEngine: state.setEditorEngine })),
  );

  return (
    <Select
      label={t('pages.server.files.settings.editorEngine', {})}
      className={className}
      value={editorEngine}
      onChange={(value) => setEditorEngine(ENGINES.find((engine) => engine.value === value)?.value ?? 'monaco')}
      data={[...ENGINES]}
    />
  );
}

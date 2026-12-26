import { useRef } from 'react';
import { formatSize } from '../../core/response/format';
import { es } from '../../i18n/es';
import { Button } from '../../ui/Button';

export interface ChosenFile {
  name: string;
  size: number;
}

interface ImportFileCardProps {
  file: ChosenFile | null;
  onChoose: (file: File) => void;
}

const FILE_TYPES = '.json,.yaml,.yml,.txt,.sh,.bat';

function DocumentIcon() {
  return (
    <svg
      width="28"
      height="28"
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      className="shrink-0 text-fg-muted"
    >
      <path d="M6 3h8l4 4v14H6z" />
      <path d="M14 3v4h4" />
    </svg>
  );
}

/** The file that will be imported, or the invitation to pick one. */
export function ImportFileCard({ file, onChoose }: ImportFileCardProps) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="flex items-center gap-3 rounded-lg border border-dashed border-border-strong bg-field px-4 py-3.5">
      <DocumentIcon />
      <div className="min-w-0 flex-1">
        <div className="truncate font-medium">{file?.name ?? es.importer.noFile}</div>
        {file && <div className="text-xs text-fg-muted">{formatSize(file.size)}</div>}
      </div>
      <Button onClick={() => input.current?.click()}>
        {file ? es.importer.changeFile : es.importer.chooseFile}
      </Button>
      <input
        ref={input}
        type="file"
        hidden
        accept={FILE_TYPES}
        aria-label={es.importer.chooseFile}
        onChange={(event) => {
          const chosen = event.target.files?.[0];
          if (chosen) onChoose(chosen);
        }}
      />
    </div>
  );
}

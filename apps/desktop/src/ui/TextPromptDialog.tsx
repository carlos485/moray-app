import { useState, type FormEvent } from 'react';
import { es } from '../i18n/es';
import { Button } from './Button';
import { Dialog } from './Dialog';

interface TextPromptDialogProps {
  title: string;
  label: string;
  initialValue?: string;
  submitLabel: string;
  onSubmit: (value: string) => void;
  onClose: () => void;
}

/** Own prompt: `prompt()` is unreliable in the webview (CLAUDE.md). */
export function TextPromptDialog({
  title,
  label,
  initialValue = '',
  submitLabel,
  onSubmit,
  onClose,
}: TextPromptDialogProps) {
  const [value, setValue] = useState(initialValue);
  const trimmed = value.trim();

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (trimmed !== '') onSubmit(trimmed);
  };

  return (
    <Dialog title={title} onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-3">
        <label className="flex flex-col gap-1">
          <span className="text-fg-muted">{label}</span>
          <input
            autoFocus
            value={value}
            onChange={(event) => setValue(event.target.value)}
            className="rounded border border-border-strong bg-field px-2 py-1 text-fg"
          />
        </label>
        <div className="flex justify-end gap-2">
          <Button onClick={onClose}>{es.common.cancel}</Button>
          <Button type="submit" variant="primary" disabled={trimmed === ''}>
            {submitLabel}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

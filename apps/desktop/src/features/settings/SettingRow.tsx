import type { ReactNode } from 'react';

interface SettingRowProps {
  title: string;
  hint: string;
  /** The control that changes or opens this setting. */
  children: ReactNode;
}

export function SettingRow({ title, hint, children }: SettingRowProps) {
  return (
    <div className="flex items-center gap-4">
      <div className="min-w-0 flex-1">
        <div className="font-medium">{title}</div>
        <div className="text-xs text-fg-muted">{hint}</div>
      </div>
      {children}
    </div>
  );
}

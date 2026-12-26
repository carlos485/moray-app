import { es } from '../../i18n/es';
import type { Outcome } from './ImportForm';

/** What the import did, and what it could not carry over. */
export function ImportOutcomeSummary({ outcome }: { outcome: Outcome }) {
  return (
    <div className="flex flex-col gap-3">
      <p role="status">{outcome.message}</p>
      {outcome.warnings.length > 0 && (
        <div className="rounded border border-border bg-bg p-2 text-xs">
          <p className="mb-1 font-semibold">{es.importer.warningsTitle}</p>
          <ul className="list-disc pl-4">
            {outcome.warnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

import { es } from '../../i18n/es';
import type { ReportedLog, ScriptReport } from '../../state/script-flow';

const LEVEL_CLASS: Record<ReportedLog['level'], string> = {
  log: 'text-fg',
  warn: 'text-warn',
  error: 'text-method-delete',
};

/** The result of every `moray.test`, in the order they were declared. */
export function TestsView({ report }: { report: ScriptReport }) {
  const { tests } = report;
  if (tests.length === 0) return <p className="text-fg-muted">{es.scripts.report.noTests}</p>;
  const passed = tests.filter((test) => test.passed).length;

  return (
    <div className="flex flex-col gap-2 text-sm">
      <p role="status" className="text-fg-muted">
        {es.scripts.report.summary(passed, tests.length)}
      </p>
      <ul>
        {tests.map((test, index) => (
          <li key={index} className="flex flex-col py-0.5">
            <span className="flex items-center gap-2">
              <span
                aria-label={test.passed ? es.scripts.report.passed : es.scripts.report.failed}
                className={test.passed ? 'text-method-get' : 'text-method-delete'}
              >
                {test.passed ? '✓' : '✗'}
              </span>
              <span>{test.name}</span>
            </span>
            {test.message && (
              <span className="pl-6 font-mono text-xs text-method-delete">{test.message}</span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** What the scripts wrote with `moray.log`, plus the warnings and errors the runtime added. */
export function ConsoleView({ report }: { report: ScriptReport }) {
  if (report.logs.length === 0) return <p className="text-fg-muted">{es.scripts.report.noLogs}</p>;

  return (
    <ul className="font-mono text-xs">
      {report.logs.map((log, index) => (
        <li key={index} className={`flex gap-2 py-0.5 ${LEVEL_CLASS[log.level]}`}>
          <span className="text-fg-muted">{es.scripts.report.phase[log.phase]}</span>
          <span className="whitespace-pre-wrap break-all">
            {log.level === 'warn' && '⚠ '}
            {log.text}
          </span>
        </li>
      ))}
    </ul>
  );
}

import { InitialVariables } from '../../core/environments/environment-setup';
import { es } from '../../i18n/es';

interface InitialVariablesChoiceProps {
  sourceName: string;
  sourceVariableCount: number;
  value: InitialVariables;
  onChange: (value: InitialVariables) => void;
}

interface Option {
  value: InitialVariables;
  title: string;
  hint: string;
}

function Choice({
  option,
  selected,
  onSelect,
}: {
  option: Option;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <label
      className={`flex items-start gap-2 rounded-md border px-2.5 py-[7px] ${
        selected ? 'border-accent bg-selsoft' : 'border-border'
      }`}
    >
      <input
        type="radio"
        name="initial-variables"
        checked={selected}
        className="mt-0.5 accent-accent"
        onChange={onSelect}
      />
      <span className="flex flex-col gap-px">
        <span className="font-medium text-fg">{option.title}</span>
        <span className="text-xs text-fg-muted">{option.hint}</span>
      </span>
    </label>
  );
}

/** What the new environment starts with, copied from the one that is active. */
export function InitialVariablesChoice({
  sourceName,
  sourceVariableCount,
  value,
  onChange,
}: InitialVariablesChoiceProps) {
  const form = es.environments.form;
  const options: Option[] = [
    {
      value: InitialVariables.Empty,
      title: form.startEmpty,
      hint: form.startEmptyHint,
    },
    {
      value: InitialVariables.Names,
      title: form.copyNames(sourceName),
      hint: form.copyNamesHint(sourceVariableCount),
    },
    {
      value: InitialVariables.NamesAndValues,
      title: form.copyValues(sourceName),
      hint: form.copyValuesHint,
    },
  ];

  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1.5 text-fg-muted">{form.initialVariables}</legend>
      {options.map((option) => (
        <Choice
          key={option.value}
          option={option}
          selected={value === option.value}
          onSelect={() => onChange(option.value)}
        />
      ))}
      <p className="text-xs leading-[17px] text-fg-muted">{form.secretsNote}</p>
    </fieldset>
  );
}

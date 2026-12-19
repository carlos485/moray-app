import { undo } from '@codemirror/commands';
import { EditorView } from '@codemirror/view';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import type { KeyValue } from '../core/model';
import { es } from '../i18n/es';
import { typeIntoCodeInput } from '../test/app-fixtures';
import { KeyValueTable } from './KeyValueTable';

const noVariableInfo = () => ({ found: true, text: '' });

function Table({ initial }: { initial: KeyValue[] }) {
  const [rows, setRows] = useState(initial);
  return (
    <>
      <KeyValueTable rows={rows} onChange={setRows} variableInfo={noVariableInfo} />
      <output aria-label="rows">{JSON.stringify(rows.map((row) => row.key))}</output>
    </>
  );
}

const row = (key: string): KeyValue => ({ key, value: '', enabled: true });
const keys = () => JSON.parse(screen.getByLabelText('rows').textContent ?? '[]') as string[];

describe('KeyValueTable', () => {
  it('should_remove_only_the_chosen_row', () => {
    render(<Table initial={[row('a'), row('b'), row('c')]} />);

    fireEvent.click(screen.getByRole('button', { name: `${es.editor.keyValue.remove} 2` }));

    expect(keys()).toEqual(['a', 'c']);
  });

  it('should_not_bring_back_the_text_of_a_removed_row_when_undoing_in_the_next_one', () => {
    render(<Table initial={[row('a'), row('b')]} />);
    typeIntoCodeInput(`${es.editor.keyValue.key} 1`, 'x');
    fireEvent.click(screen.getByRole('button', { name: `${es.editor.keyValue.remove} 1` }));
    const survivor = EditorView.findFromDOM(
      screen.getByRole('textbox', { name: `${es.editor.keyValue.key} 1` }),
    );

    act(() => void (survivor && undo(survivor)));

    expect(keys()).toEqual(['b']);
  });

  it('should_add_an_empty_row', () => {
    render(<Table initial={[row('a')]} />);

    fireEvent.click(screen.getByRole('button', { name: es.editor.keyValue.add }));

    expect(keys()).toEqual(['a', '']);
  });
});

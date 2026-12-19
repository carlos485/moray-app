import { EditorView } from '@codemirror/view';
import { act, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { CodeInput } from './CodeInput';

const LABEL = 'Campo';

function viewOf(): EditorView {
  const view = EditorView.findFromDOM(screen.getByRole('textbox', { name: LABEL }));
  if (!view) throw new Error('No CodeMirror view found');
  return view;
}

describe('CodeInput', () => {
  it('should_reject_a_line_break_typed_or_pasted_by_the_user_in_a_single_line_input', () => {
    const onChange = vi.fn();
    render(<CodeInput value="a" onChange={onChange} ariaLabel={LABEL} />);

    act(() => viewOf().dispatch({ changes: { from: 1, insert: '\nb' } }));

    expect(viewOf().state.doc.toString()).toBe('a');
    expect(onChange).not.toHaveBeenCalled();
  });

  it('should_mirror_a_value_with_line_breaks_when_it_comes_from_the_model', () => {
    const onChange = vi.fn();
    const { rerender } = render(<CodeInput value="a" onChange={onChange} ariaLabel={LABEL} />);

    rerender(<CodeInput value={'one\ntwo'} onChange={onChange} ariaLabel={LABEL} />);

    expect(viewOf().state.doc.toString()).toBe('one\ntwo');
    expect(onChange).not.toHaveBeenCalled();
  });

  it('should_accept_line_breaks_when_the_input_is_multiline', () => {
    const onChange = vi.fn();
    render(<CodeInput multiline value="a" onChange={onChange} ariaLabel={LABEL} />);

    act(() => viewOf().dispatch({ changes: { from: 1, insert: '\nb' } }));

    expect(onChange).toHaveBeenCalledWith('a\nb');
  });
});

import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import type { Extension } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { tags } from '@lezer/highlight';

const FONT_SIZE = '13px';

const editorTheme = EditorView.theme({
  '&': {
    color: 'var(--fg)',
    backgroundColor: 'transparent',
    fontFamily: 'var(--code-font, var(--font-mono))',
    fontSize: FONT_SIZE,
  },
  '&.cm-focused': { outline: 'none' },
  '.cm-content': { caretColor: 'var(--fg)', padding: '4px 0' },
  '.cm-line': { padding: '0 4px' },
  '.cm-cursor': { borderLeftColor: 'var(--fg)' },
  '.cm-placeholder': { color: 'var(--fg-muted)' },
  '.cm-selectionBackground, &.cm-focused .cm-selectionBackground': {
    backgroundColor: 'color-mix(in srgb, var(--accent) 30%, transparent)',
  },
  '.cm-variable': {
    backgroundColor: 'var(--var-bg)',
    borderRadius: '3px',
    padding: '0 2px',
  },
  '.cm-variable-missing': {
    color: 'var(--method-delete)',
    textDecoration: 'underline wavy var(--method-delete)',
  },
  '.cm-tooltip': {
    border: '1px solid var(--border-strong)',
    backgroundColor: 'var(--pop)',
    borderRadius: '6px',
    color: 'var(--fg)',
  },
  '.cm-variable-tooltip': { padding: '2px 8px', fontSize: '12px' },
});

const jsonHighlight = HighlightStyle.define([
  { tag: tags.propertyName, color: 'var(--syn-key)' },
  { tag: tags.string, color: 'var(--syn-str)' },
  { tag: [tags.number, tags.bool, tags.null], color: 'var(--syn-num)' },
]);

export const codeInputTheme: Extension = [editorTheme, syntaxHighlighting(jsonHighlight)];

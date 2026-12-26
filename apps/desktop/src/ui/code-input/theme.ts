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
  '.cm-path-param': {
    color: 'var(--pv)',
    backgroundColor: 'var(--pv-bg)',
    border: '1px solid var(--pv-line)',
    borderRadius: '4px',
    padding: '0 3px',
  },
  '.cm-path-menu': { width: '22.5rem', padding: '6px', fontSize: '12.5px' },
  '.cm-path-title': {
    display: 'block',
    padding: '4px 8px',
    fontSize: '11px',
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: '0.06em',
    color: 'var(--fg-muted)',
  },
  '.cm-path-option': {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    padding: '6px 8px',
    borderRadius: '5px',
    cursor: 'pointer',
  },
  '.cm-path-option:hover': { backgroundColor: 'var(--chip)' },
  '.cm-path-option[aria-selected="true"]': { backgroundColor: 'var(--sel)' },
  '.cm-path-usage': { flex: '1', color: 'var(--fg-muted)' },
  '.cm-path-create': { color: 'var(--accent)' },
  '.cm-path-key': { fontFamily: 'var(--font-mono)', fontSize: '11px', color: 'var(--fg-muted)' },
  '.cm-path-hint': {
    display: 'block',
    padding: '6px 8px 2px',
    borderTop: '1px solid var(--border)',
    fontSize: '12px',
    color: 'var(--fg-muted)',
  },
  '.cm-variable-missing': {
    color: 'var(--method-delete)',
    backgroundColor: 'color-mix(in srgb, var(--method-delete) 10%, transparent)',
    borderBottom: '1px dashed var(--method-delete)',
    borderRadius: '2px',
    padding: '0 2px',
  },
  '.cm-tooltip': {
    border: '1px solid var(--border-strong)',
    backgroundColor: 'var(--pop)',
    borderRadius: '6px',
    color: 'var(--fg)',
  },
  '.cm-variable-tooltip': { padding: '2px 8px', fontSize: '12px' },
  '.cm-variable-tooltip-card': {
    padding: '8px 10px',
    lineHeight: '18px',
    maxWidth: '280px',
    fontFamily: 'var(--font-sans)',
  },
  '.cm-variable-value': { fontFamily: 'var(--font-mono)', wordBreak: 'break-all' },
  '.cm-variable-origin': { color: 'var(--fg-muted)' },
  '.cm-variable-kind': { color: 'var(--fg)' },
  '.cm-variable-warning': { color: 'var(--warn)' },
  '.cm-variable-title': { fontFamily: 'var(--font-mono)', marginBottom: '4px' },
  '.cm-variable-title::before': {
    content: '""',
    display: 'inline-block',
    width: '8px',
    height: '8px',
    marginRight: '6px',
    borderRadius: '50%',
    backgroundColor: 'var(--method-delete)',
  },
  '.cm-variable-actions': { display: 'flex', gap: '6px', marginTop: '8px' },
  '.cm-variable-create': {
    backgroundColor: 'var(--accent)',
    color: 'var(--on-accent)',
    borderRadius: '4px',
    padding: '4px 10px',
    fontWeight: '600',
  },
  '.cm-variable-use': {
    border: '1px solid var(--border-strong)',
    borderRadius: '4px',
    padding: '4px 10px',
  },
  '.cm-variable-list': {
    display: 'flex',
    flexDirection: 'column',
    maxHeight: '140px',
    overflowY: 'auto',
    marginTop: '6px',
  },
  '.cm-variable-option': {
    textAlign: 'left',
    fontFamily: 'var(--font-mono)',
    borderRadius: '4px',
    padding: '2px 6px',
  },
  '.cm-variable-option:hover': { backgroundColor: 'var(--sel)' },
  '.cm-gutters': {
    backgroundColor: 'transparent',
    color: 'var(--gutter)',
    border: 'none',
    paddingRight: '4px',
  },
  '.cm-lineNumbers .cm-gutterElement': { padding: '0 6px 0 10px' },
});

const jsonHighlight = HighlightStyle.define([
  { tag: tags.propertyName, color: 'var(--syn-key)' },
  { tag: tags.string, color: 'var(--syn-str)' },
  { tag: [tags.number, tags.bool, tags.null], color: 'var(--syn-num)' },
]);

export const codeInputTheme: Extension = [editorTheme, syntaxHighlighting(jsonHighlight)];

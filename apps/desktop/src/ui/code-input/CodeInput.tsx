import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
import { json } from '@codemirror/lang-json';
import { Annotation, EditorState, Transaction, type Extension } from '@codemirror/state';
import {
  EditorView,
  keymap,
  lineNumbers,
  placeholder as placeholderExtension,
} from '@codemirror/view';
import { useEffect, useRef } from 'react';
import { pathParamHighlight } from './path-param-highlight';
import { pathParamMenu, type PathParamSource } from './path-param-menu';
import { codeInputTheme } from './theme';
import {
  refreshVariables,
  variableHighlight,
  type VariableInfoProvider,
} from './variable-highlight';

/** Marks edits that mirror a prop change, so they are not reported back through `onChange`. */
const externalChange = Annotation.define<boolean>();

const NO_PATH_PARAMS: PathParamSource = () => [];

const NO_VARIABLE_INFO: VariableInfoProvider = () => ({ found: true, text: '' });

interface CodeInputProps {
  value: string;
  onChange: (value: string) => void;
  ariaLabel: string;
  multiline?: boolean;
  /** A gutter with line numbers, for editors that hold code or a document. */
  gutter?: boolean;
  language?: 'json';
  /** The text is a URL: its `:name` segments are highlighted. */
  isUrl?: boolean;
  /** Offered when a `:` starts a segment of a URL. */
  pathParamSource?: PathParamSource;
  placeholder?: string;
  variableInfo?: VariableInfoProvider;
  /** Drops the box (border and fill) for inputs that sit inside a box of their own. */
  bare?: boolean;
  className?: string;
}

/**
 * A single-line input cannot receive line breaks from the user: pasted text with them is
 * rejected. A value that comes from the model is mirrored as is, or the editor and the model
 * would disagree about what is sent.
 */
const singleLine = EditorState.transactionFilter.of((transaction) => {
  const isMirroringModel = transaction.annotation(externalChange) === true;
  return transaction.docChanged && transaction.newDoc.lines > 1 && !isMirroringModel
    ? []
    : transaction;
});

function buildExtensions(
  props: Pick<
    CodeInputProps,
    'ariaLabel' | 'multiline' | 'gutter' | 'language' | 'placeholder' | 'isUrl'
  >,
  handlers: {
    onDocChange: (value: string) => void;
    provider: () => VariableInfoProvider;
    pathParams: () => PathParamSource;
  },
): Extension[] {
  return [
    // Before the default keymap, so its keys win while the menu is open.
    ...(props.isUrl ? [pathParamMenu(handlers.pathParams), pathParamHighlight] : []),
    history(),
    keymap.of([...defaultKeymap, ...historyKeymap]),
    codeInputTheme,
    variableHighlight(handlers.provider),
    EditorView.contentAttributes.of({ 'aria-label': props.ariaLabel }),
    EditorView.updateListener.of((update) => {
      const isExternal = update.transactions.some((transaction) =>
        transaction.annotation(externalChange),
      );
      if (update.docChanged && !isExternal) handlers.onDocChange(update.state.doc.toString());
    }),
    ...(props.multiline ? [EditorView.lineWrapping] : [singleLine]),
    ...(props.gutter ? [lineNumbers()] : []),
    ...(props.language === 'json' ? [json()] : []),
    ...(props.placeholder ? [placeholderExtension(props.placeholder)] : []),
  ];
}

/** A single line is centered when its box is taller than the text, e.g. beside a button. */
const CENTERED_LINE_CLASS = 'flex items-center [&>.cm-editor]:min-w-0 [&>.cm-editor]:flex-1';

const BOXED_CLASS = 'rounded border border-border-strong bg-field focus-within:border-accent';

export function CodeInput({
  value,
  onChange,
  ariaLabel,
  multiline = false,
  gutter = false,
  language,
  placeholder,
  isUrl = false,
  pathParamSource = NO_PATH_PARAMS,
  variableInfo = NO_VARIABLE_INFO,
  bare = false,
  className = '',
}: CodeInputProps) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const latest = useRef({ value, onChange, variableInfo, pathParamSource });

  useEffect(() => {
    latest.current = { value, onChange, variableInfo, pathParamSource };
    view.current?.dispatch({ effects: refreshVariables.of(null) });
  }, [value, onChange, variableInfo, pathParamSource]);

  useEffect(() => {
    if (!host.current) return;
    const editor = new EditorView({
      parent: host.current,
      state: EditorState.create({
        doc: latest.current.value,
        extensions: buildExtensions(
          { ariaLabel, multiline, gutter, language, placeholder, isUrl },
          {
            onDocChange: (next) => latest.current.onChange(next),
            provider: () => latest.current.variableInfo,
            pathParams: () => latest.current.pathParamSource,
          },
        ),
      }),
    });
    view.current = editor;
    return () => {
      editor.destroy();
      view.current = null;
    };
  }, [ariaLabel, multiline, gutter, language, placeholder, isUrl]);

  useEffect(() => {
    const editor = view.current;
    if (!editor || editor.state.doc.toString() === value) return;
    editor.dispatch({
      changes: { from: 0, to: editor.state.doc.length, insert: value },
      // Mirroring the model is not a user edit: undo must never bring back a previous row's text.
      annotations: [externalChange.of(true), Transaction.addToHistory.of(false)],
    });
  }, [value]);

  return (
    <div
      ref={host}
      className={`min-w-0 ${bare ? '' : BOXED_CLASS} ${multiline ? '' : CENTERED_LINE_CLASS} ${className}`}
    />
  );
}

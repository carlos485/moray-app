import { StateEffect, type Extension } from '@codemirror/state';
import { es } from '../../i18n/es';
import {
  closeHoverTooltips,
  Decoration,
  hoverTooltip,
  ViewPlugin,
  type DecorationSet,
  type EditorView,
  type ViewUpdate,
} from '@codemirror/view';

const PLACEHOLDER_PATTERN = /\{\{\s*([^{}]+?)\s*\}\}/g;
const FOUND_CLASS = 'cm-variable';
const MISSING_CLASS = 'cm-variable-missing';
const TOOLTIP_CLASS = 'cm-variable-tooltip';

/** What the hover card of a found variable lists, line by line. */
export interface VariableDetail {
  value: string;
  /** Kind of variable: «personalizada», «ambiente»… */
  kind: string;
  /** Where it lives: «Pagos API / qa». */
  scope: string;
  /** Set when this variable hides another of the same name. */
  warning: string | null;
}

/** What the hover card of an undefined variable offers. */
export interface MissingVariable {
  name: string;
  environmentName: string | null;
  /** Defined names that could replace the undefined one. */
  alternatives: string[];
  create: () => void;
}

export interface VariableInfo {
  found: boolean;
  missing?: MissingVariable;
  /** Plain text of the hover: the resolved value and where it comes from. */
  text: string;
  detail?: VariableDetail;
}

export type VariableInfoProvider = (name: string) => VariableInfo;

/** Dispatch after the provider changed so decorations are recomputed. */
export const refreshVariables = StateEffect.define<null>();

function buildDecorations(view: EditorView, provider: () => VariableInfoProvider): DecorationSet {
  const marks = [];
  for (const { from, to } of view.visibleRanges) {
    const text = view.state.doc.sliceString(from, to);
    for (const match of text.matchAll(PLACEHOLDER_PATTERN)) {
      const start = from + match.index;
      const { found } = provider()(match[1]);
      marks.push(
        Decoration.mark({ class: found ? FOUND_CLASS : MISSING_CLASS }).range(
          start,
          start + match[0].length,
        ),
      );
    }
  }
  return Decoration.set(marks);
}

function isRefresh(update: ViewUpdate): boolean {
  return update.transactions.some((transaction) =>
    transaction.effects.some((effect) => effect.is(refreshVariables)),
  );
}

function plainCard(text: string): HTMLElement {
  const dom = document.createElement('div');
  dom.className = TOOLTIP_CLASS;
  dom.textContent = text;
  return dom;
}

function line(className: string, text: string): HTMLElement {
  const element = document.createElement('div');
  element.className = className;
  element.textContent = text;
  return element;
}

function detailCard(detail: VariableDetail): HTMLElement {
  const dom = document.createElement('div');
  dom.className = `${TOOLTIP_CLASS} ${TOOLTIP_CLASS}-card`;
  dom.append(line('cm-variable-value', detail.value));
  const origin = line('cm-variable-origin', `${es.editor.variable.from} `);
  const kind = document.createElement('span');
  kind.className = 'cm-variable-kind';
  kind.textContent = detail.kind;
  origin.append(kind, detail.scope ? ` · ${detail.scope}` : '');
  dom.append(origin);
  if (detail.warning) dom.append(line('cm-variable-warning', detail.warning));
  return dom;
}

function actionButton(className: string, label: string, onClick: () => void): HTMLElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = className;
  button.textContent = label;
  button.addEventListener('click', onClick);
  return button;
}

/** The card of an undefined variable: create it, or swap it for one that exists. */
export function missingCard(
  missing: MissingVariable,
  actions: { replaceWith: (name: string) => void; close: () => void },
): HTMLElement {
  const copy = es.editor.variable;
  const dom = document.createElement('div');
  dom.className = `${TOOLTIP_CLASS} ${TOOLTIP_CLASS}-card`;
  const title = line('cm-variable-title', `${missing.name} `);
  const status = document.createElement('span');
  status.className = 'cm-variable-origin';
  status.textContent = copy.notDefined;
  title.append(status);
  dom.append(title, line('cm-variable-origin', copy.missingBody(missing.environmentName)));

  const buttons = line('cm-variable-actions', '');
  buttons.append(
    actionButton('cm-variable-create', copy.create, () => {
      actions.close();
      missing.create();
    }),
  );
  if (missing.alternatives.length > 0) {
    const useExisting = actionButton('cm-variable-use', copy.useExisting, () => {
      const list = line('cm-variable-list', '');
      for (const name of missing.alternatives) {
        list.append(actionButton('cm-variable-option', name, () => actions.replaceWith(name)));
      }
      useExisting.remove();
      dom.append(list);
    });
    buttons.append(useExisting);
  }
  dom.append(buttons);
  return dom;
}

function placeholderTooltip(provider: () => VariableInfoProvider): Extension {
  return hoverTooltip((view, position) => {
    const line = view.state.doc.lineAt(position);
    for (const match of line.text.matchAll(PLACEHOLDER_PATTERN)) {
      const from = line.from + match.index;
      const to = from + match[0].length;
      if (position < from || position > to) continue;
      const info = provider()(match[1]);
      return {
        pos: from,
        end: to,
        above: true,
        create: () => {
          if (info.missing) {
            const close = () => view.dispatch({ effects: closeHoverTooltips });
            const replaceWith = (name: string) => {
              view.dispatch({ changes: { from, to, insert: `{{${name}}}` } });
              close();
            };
            return { dom: missingCard(info.missing, { replaceWith, close }) };
          }
          return { dom: info.detail ? detailCard(info.detail) : plainCard(info.text) };
        },
      };
    }
    return null;
  });
}

/** Highlights `{{variable}}` placeholders and explains them on hover (SPEC §3.4). */
export function variableHighlight(provider: () => VariableInfoProvider): Extension {
  const plugin = ViewPlugin.fromClass(
    class {
      decorations: DecorationSet;

      constructor(view: EditorView) {
        this.decorations = buildDecorations(view, provider);
      }

      update(update: ViewUpdate) {
        if (update.docChanged || update.viewportChanged || isRefresh(update)) {
          this.decorations = buildDecorations(update.view, provider);
        }
      }
    },
    { decorations: (instance) => instance.decorations },
  );
  return [plugin, placeholderTooltip(provider)];
}

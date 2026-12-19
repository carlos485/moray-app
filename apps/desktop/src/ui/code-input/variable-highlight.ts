import { StateEffect, type Extension } from '@codemirror/state';
import {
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

export interface VariableInfo {
  found: boolean;
  /** Text shown on hover: the resolved value and where it comes from. */
  text: string;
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

function placeholderTooltip(provider: () => VariableInfoProvider): Extension {
  return hoverTooltip((view, position) => {
    const line = view.state.doc.lineAt(position);
    for (const match of line.text.matchAll(PLACEHOLDER_PATTERN)) {
      const from = line.from + match.index;
      const to = from + match[0].length;
      if (position < from || position > to) continue;
      const { text } = provider()(match[1]);
      return {
        pos: from,
        end: to,
        above: true,
        create: () => {
          const dom = document.createElement('div');
          dom.className = TOOLTIP_CLASS;
          dom.textContent = text;
          return { dom };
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

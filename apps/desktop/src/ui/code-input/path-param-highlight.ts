import { Decoration, ViewPlugin, type EditorView, type ViewUpdate } from '@codemirror/view';
import { findPathParams } from '../../core/url/url';

const PATH_PARAM_MARK = Decoration.mark({ class: 'cm-path-param' });

function buildDecorations(view: EditorView) {
  const marks = findPathParams(view.state.doc.toString()).map(({ from, to }) =>
    PATH_PARAM_MARK.range(from, to),
  );
  return Decoration.set(marks);
}

/** Tells the `:name` segments of a URL apart from its `{{variables}}` (SPEC §6.3). */
export const pathParamHighlight = ViewPlugin.fromClass(
  class {
    decorations;

    constructor(view: EditorView) {
      this.decorations = buildDecorations(view);
    }

    update(update: ViewUpdate) {
      if (update.docChanged) this.decorations = buildDecorations(update.view);
    }
  },
  { decorations: (instance) => instance.decorations },
);

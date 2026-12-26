import { Prec, StateEffect, StateField, type EditorState, type Extension } from '@codemirror/state';
import { EditorView, keymap, showTooltip, type Tooltip } from '@codemirror/view';
import {
  pathParamTrigger,
  type PathParamSuggestion,
  type PathParamTrigger,
} from '../../core/url/path-param-suggestions';
import { es } from '../../i18n/es';

export type PathParamSource = (url: string, trigger: PathParamTrigger) => PathParamSuggestion[];

interface Menu {
  trigger: PathParamTrigger;
  options: PathParamSuggestion[];
  /** `options.length` stands for «create what was typed». */
  highlighted: number;
  /** The user picked a row with the arrows, so Enter takes it. */
  moved: boolean;
}

const moveHighlight = StateEffect.define<number>();
const closeMenu = StateEffect.define<null>();

function rowCount(menu: Menu): number {
  return menu.options.length + (menu.trigger.typed === '' ? 0 : 1);
}

function openMenu(state: EditorState, source: PathParamSource): Menu | null {
  const trigger = pathParamTrigger(state.doc.toString(), state.selection.main.head);
  if (!trigger) return null;
  const menu = {
    trigger,
    options: source(state.doc.toString(), trigger),
    highlighted: 0,
    moved: false,
  };
  return rowCount(menu) === 0 ? null : menu;
}

/** Accepting a suggestion replaces what was typed; «create» keeps it as it is. */
function accept(view: EditorView, menu: Menu, row: number) {
  const { from, typed } = menu.trigger;
  const name = menu.options[row]?.name ?? typed;
  view.dispatch({
    changes: { from: from + 1, to: from + 1 + typed.length, insert: name },
    selection: { anchor: from + 1 + name.length },
    effects: closeMenu.of(null),
  });
  view.focus();
}

function chip(name: string): HTMLElement {
  const element = document.createElement('span');
  element.className = 'cm-path-param';
  element.textContent = `:${name}`;
  return element;
}

function note(className: string, text: string): HTMLElement {
  const element = document.createElement('span');
  element.className = className;
  element.textContent = text;
  return element;
}

function optionRow(view: EditorView, menu: Menu, row: number): HTMLElement {
  const copy = es.editor.pathMenu;
  const option = menu.options[row];
  const element = document.createElement('div');
  element.className = 'cm-path-option';
  element.setAttribute('role', 'option');
  element.setAttribute('aria-selected', String(row === menu.highlighted));
  if (option) {
    const usage =
      option.endpointCount === 1
        ? copy.usedIn(option.endpointName)
        : copy.usedInMany(option.endpointCount);
    element.append(chip(option.name), note('cm-path-usage', usage));
  } else {
    element.append(note('cm-path-create', copy.create), chip(menu.trigger.typed));
    element.append(note('cm-path-usage', ''));
  }
  if (row === menu.highlighted) element.append(note('cm-path-key', option ? 'Tab' : 'Enter'));
  // `mousedown` instead of `click`: the editor must not lose the focus first.
  element.addEventListener('mousedown', (event) => {
    event.preventDefault();
    accept(view, menu, row);
  });
  return element;
}

function menuDom(view: EditorView, menu: Menu): HTMLElement {
  const copy = es.editor.pathMenu;
  const dom = document.createElement('div');
  dom.className = 'cm-path-menu';
  dom.setAttribute('role', 'listbox');
  dom.setAttribute('aria-label', copy.title);
  dom.append(note('cm-path-title', copy.title));
  for (let row = 0; row < rowCount(menu); row += 1) dom.append(optionRow(view, menu, row));
  dom.append(note('cm-path-hint', copy.hint));
  return dom;
}

function tooltipOf(menu: Menu): Tooltip {
  return {
    pos: menu.trigger.from,
    above: false,
    create: (view) => ({ dom: menuDom(view, menu) }),
  };
}

function menuField(source: () => PathParamSource): StateField<Menu | null> {
  return StateField.define<Menu | null>({
    create: () => null,
    update(menu, transaction) {
      for (const effect of transaction.effects) {
        if (effect.is(closeMenu)) return null;
        if (effect.is(moveHighlight) && menu) {
          return { ...menu, highlighted: effect.value, moved: true };
        }
      }
      // Only typing opens it; once open it follows deletions too.
      const isTyping = transaction.isUserEvent('input') || (menu && transaction.docChanged);
      if (isTyping) return openMenu(transaction.state, source());
      return transaction.selection || transaction.docChanged ? null : menu;
    },
    provide: (field) =>
      showTooltip.compute([field], (state) => {
        const menu = state.field(field);
        return menu ? tooltipOf(menu) : null;
      }),
  });
}

function menuKeys(field: StateField<Menu | null>): Extension {
  const withMenu = (action: (view: EditorView, menu: Menu) => void) => (view: EditorView) => {
    const menu = view.state.field(field);
    if (!menu) return false;
    action(view, menu);
    return true;
  };
  const move = (step: number) =>
    withMenu((view, menu) => {
      const next = (menu.highlighted + step + rowCount(menu)) % rowCount(menu);
      view.dispatch({ effects: moveHighlight.of(next) });
    });
  const close = withMenu((view) => view.dispatch({ effects: closeMenu.of(null) }));
  const enter = withMenu((view, menu) =>
    accept(view, menu, menu.moved ? menu.highlighted : menu.options.length),
  );
  return Prec.highest(
    keymap.of([
      { key: 'ArrowDown', run: move(1) },
      { key: 'ArrowUp', run: move(-1) },
      { key: 'Tab', run: withMenu((view, menu) => accept(view, menu, menu.highlighted)) },
      { key: 'Enter', run: enter },
      { key: 'Escape', run: close },
    ]),
  );
}

/** The list that opens when a `:` starts a segment of a URL (SPEC §6.3). */
export function pathParamMenu(source: () => PathParamSource): Extension {
  const field = menuField(source);
  return [
    field,
    menuKeys(field),
    EditorView.domEventHandlers({
      blur: (_event, view) => {
        view.dispatch({ effects: closeMenu.of(null) });
      },
    }),
  ];
}

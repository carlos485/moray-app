import { describe, expect, it } from 'vitest';
import {
  EMPTY_WORKSPACE,
  activateCollection,
  closeCollection,
  closeEndpoint,
  dismissEnvironmentHint,
  getCollectionWorkspace,
  getRecentEndpointIds,
  isEnvironmentHintDismissed,
  openCollection,
  openEndpoint,
  pruneEndpoints,
  pruneWorkspace,
  selectEndpoint,
  showHome,
} from './workspace-logic';

const COLLECTION_A = 'collection-a';
const COLLECTION_B = 'collection-b';
const COLLECTION_C = 'collection-c';

function openThree() {
  return [COLLECTION_A, COLLECTION_B, COLLECTION_C].reduce(openCollection, EMPTY_WORKSPACE);
}

describe('collection tabs', () => {
  it('should_activate_existing_tab_when_collection_is_opened_twice', () => {
    const state = openCollection(openCollection(EMPTY_WORKSPACE, COLLECTION_A), COLLECTION_B);

    const reopened = openCollection(state, COLLECTION_A);

    expect(reopened.openCollectionIds).toEqual([COLLECTION_A, COLLECTION_B]);
    expect(reopened.activeCollectionId).toBe(COLLECTION_A);
  });

  it('should_ignore_activation_when_collection_is_not_open', () => {
    expect(activateCollection(EMPTY_WORKSPACE, COLLECTION_A)).toBe(EMPTY_WORKSPACE);
  });

  it('should_show_the_home_screen_without_closing_any_tab', () => {
    const state = showHome(openThree());

    expect(state.activeCollectionId).toBeNull();
    expect(state.openCollectionIds).toEqual([COLLECTION_A, COLLECTION_B, COLLECTION_C]);
  });

  it('should_reactivate_a_tab_after_showing_the_home_screen', () => {
    const state = activateCollection(showHome(openThree()), COLLECTION_B);

    expect(state.activeCollectionId).toBe(COLLECTION_B);
  });

  it('should_activate_right_neighbour_when_active_tab_is_closed', () => {
    const state = activateCollection(openThree(), COLLECTION_B);

    expect(closeCollection(state, COLLECTION_B).activeCollectionId).toBe(COLLECTION_C);
  });

  it('should_activate_left_neighbour_when_last_active_tab_is_closed', () => {
    expect(closeCollection(openThree(), COLLECTION_C).activeCollectionId).toBe(COLLECTION_B);
  });

  it('should_keep_active_tab_when_another_tab_is_closed', () => {
    expect(closeCollection(openThree(), COLLECTION_A).activeCollectionId).toBe(COLLECTION_C);
  });

  it('should_have_no_active_tab_when_last_tab_is_closed', () => {
    const state = closeCollection(openCollection(EMPTY_WORKSPACE, COLLECTION_A), COLLECTION_A);

    expect(state.activeCollectionId).toBeNull();
  });

  it('should_forget_open_endpoints_when_collection_is_closed', () => {
    const state = openEndpoint(openCollection(EMPTY_WORKSPACE, COLLECTION_A), COLLECTION_A, 'e1');

    expect(closeCollection(state, COLLECTION_A).collections).toEqual({});
  });
});

describe('open endpoints', () => {
  it('should_append_and_select_endpoint_when_opened', () => {
    const state = openEndpoint(
      openEndpoint(EMPTY_WORKSPACE, COLLECTION_A, 'e1'),
      COLLECTION_A,
      'e2',
    );

    expect(getCollectionWorkspace(state, COLLECTION_A)).toEqual({
      openEndpointIds: ['e1', 'e2'],
      selectedEndpointId: 'e2',
    });
  });

  it('should_only_select_endpoint_when_it_is_already_open', () => {
    const state = openEndpoint(
      openEndpoint(EMPTY_WORKSPACE, COLLECTION_A, 'e1'),
      COLLECTION_A,
      'e2',
    );

    const reopened = openEndpoint(state, COLLECTION_A, 'e1');

    expect(getCollectionWorkspace(reopened, COLLECTION_A)).toEqual({
      openEndpointIds: ['e1', 'e2'],
      selectedEndpointId: 'e1',
    });
  });

  it('should_ignore_selection_when_endpoint_is_not_open', () => {
    expect(selectEndpoint(EMPTY_WORKSPACE, COLLECTION_A, 'e1')).toBe(EMPTY_WORKSPACE);
  });

  it('should_select_neighbour_when_selected_endpoint_is_closed', () => {
    const state = ['e1', 'e2', 'e3'].reduce(
      (next, id) => openEndpoint(next, COLLECTION_A, id),
      EMPTY_WORKSPACE,
    );

    const closed = closeEndpoint(selectEndpoint(state, COLLECTION_A, 'e2'), COLLECTION_A, 'e2');

    expect(getCollectionWorkspace(closed, COLLECTION_A)).toEqual({
      openEndpointIds: ['e1', 'e3'],
      selectedEndpointId: 'e3',
    });
  });
});

describe('pruning after restart', () => {
  it('should_close_tabs_of_collections_that_no_longer_exist', () => {
    const pruned = pruneWorkspace(openThree(), new Set([COLLECTION_A, COLLECTION_C]));

    expect(pruned.openCollectionIds).toEqual([COLLECTION_A, COLLECTION_C]);
  });

  it('should_close_endpoints_that_no_longer_exist', () => {
    const state = ['e1', 'e2'].reduce(
      (next, id) => openEndpoint(next, COLLECTION_A, id),
      EMPTY_WORKSPACE,
    );

    const pruned = pruneEndpoints(state, COLLECTION_A, new Set(['e1']));

    expect(getCollectionWorkspace(pruned, COLLECTION_A)).toEqual({
      openEndpointIds: ['e1'],
      selectedEndpointId: 'e1',
    });
  });
});

describe('environment hint', () => {
  it('should_remember_the_collections_whose_hint_was_dismissed', () => {
    const state = dismissEnvironmentHint(EMPTY_WORKSPACE, COLLECTION_A);

    expect(isEnvironmentHintDismissed(state, COLLECTION_A)).toBe(true);
    expect(isEnvironmentHintDismissed(state, COLLECTION_B)).toBe(false);
  });

  it('should_keep_the_dismissal_when_the_collection_tab_is_closed', () => {
    const opened = openCollection(EMPTY_WORKSPACE, COLLECTION_A);
    const dismissed = dismissEnvironmentHint(opened, COLLECTION_A);

    const closed = closeCollection(dismissed, COLLECTION_A);

    expect(isEnvironmentHintDismissed(closed, COLLECTION_A)).toBe(true);
  });
});

describe('recent endpoints', () => {
  it('should_list_the_latest_opened_endpoint_first_without_repeating_it', () => {
    const state = ['e1', 'e2', 'e3', 'e1'].reduce(
      (next, id) => openEndpoint(next, COLLECTION_A, id),
      EMPTY_WORKSPACE,
    );

    expect(getRecentEndpointIds(state, COLLECTION_A)).toEqual(['e1', 'e3', 'e2']);
  });

  it('should_move_an_endpoint_to_the_front_when_it_is_selected', () => {
    const opened = ['e1', 'e2'].reduce(
      (next, id) => openEndpoint(next, COLLECTION_A, id),
      EMPTY_WORKSPACE,
    );

    const state = selectEndpoint(opened, COLLECTION_A, 'e1');

    expect(getRecentEndpointIds(state, COLLECTION_A)).toEqual(['e1', 'e2']);
  });

  it('should_keep_only_the_latest_eight', () => {
    const ids = Array.from({ length: 10 }, (_, index) => `e${index}`);
    const state = ids.reduce((next, id) => openEndpoint(next, COLLECTION_A, id), EMPTY_WORKSPACE);

    expect(getRecentEndpointIds(state, COLLECTION_A)).toHaveLength(8);
    expect(getRecentEndpointIds(state, COLLECTION_A)[0]).toBe('e9');
  });

  it('should_forget_endpoints_that_no_longer_exist', () => {
    const opened = ['e1', 'e2'].reduce(
      (next, id) => openEndpoint(next, COLLECTION_A, id),
      EMPTY_WORKSPACE,
    );

    const pruned = pruneEndpoints(opened, COLLECTION_A, new Set(['e1']));

    expect(getRecentEndpointIds(pruned, COLLECTION_A)).toEqual(['e1']);
  });
});

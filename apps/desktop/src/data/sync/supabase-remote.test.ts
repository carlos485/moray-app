import { describe, expect, it, vi } from 'vitest';
import { RemoteError } from './remote';
import { createSupabaseRemote, toRemoteError } from './supabase-remote';

describe('toRemoteError', () => {
  it.each([
    [{ code: '', message: 'TypeError: fetch failed' }, 'offline'],
    [{ code: 'PGRST301', message: 'JWT expired' }, 'unauthorized'],
    [{ code: '42501', message: 'permission denied' }, 'server'],
  ])('should_classify_%j_as_%s', (error, kind) => {
    expect(toRemoteError(error).kind).toBe(kind);
  });
});

describe('createSupabaseRemote', () => {
  it('should_call_push_changes_and_unwrap_the_results', async () => {
    const rpc = vi
      .fn()
      .mockResolvedValue({ data: { results: [{ status: 'applied' }] }, error: null });
    const remote = createSupabaseRemote({ rpc } as never);

    const results = await remote.push([{ table: 'folders', op: 'delete', id: 'f1', base_rev: 2 }]);

    expect(rpc).toHaveBeenCalledWith('push_changes', {
      changes: [{ table: 'folders', op: 'delete', id: 'f1', base_rev: 2 }],
    });
    expect(results).toEqual([{ status: 'applied' }]);
  });

  it('should_call_pull_changes_with_the_cursor_and_page_size', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: { rows: {} }, error: null });

    await createSupabaseRemote({ rpc } as never).pull(7, 500);

    expect(rpc).toHaveBeenCalledWith('pull_changes', { since_rev: 7, max_rows: 500 });
  });

  it('should_throw_a_remote_error_when_the_rpc_fails', async () => {
    const rpc = vi
      .fn()
      .mockResolvedValue({ data: null, error: { code: '', message: 'fetch failed' } });

    await expect(createSupabaseRemote({ rpc } as never).listVersions()).rejects.toBeInstanceOf(
      RemoteError,
    );
  });
});

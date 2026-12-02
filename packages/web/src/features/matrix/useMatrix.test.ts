import { describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { ApiError } from '../../lib/api.js';
import { t } from '../../lib/i18n.js';
import { fakeApi, sampleMatrix } from '../../testing/fixtures.js';
import { useMatrix } from './useMatrix.js';

describe('useMatrix', () => {
  it('loads the matrix and the project list once', async () => {
    const getMatrix = vi.fn(() => Promise.resolve(sampleMatrix()));
    const api = fakeApi(sampleMatrix(), { getMatrix });
    const { result } = renderHook(() => useMatrix(api));
    expect(result.current.state.status).toBe('loading');
    await waitFor(() => {
      expect(result.current.state.status).toBe('ready');
    });
    expect(getMatrix).toHaveBeenCalledTimes(1);
  });

  it('reports a failed first load, and reload tries again', async () => {
    const getMatrix = vi
      .fn()
      .mockRejectedValueOnce(new ApiError('offline', 'The DepBoard server could not be reached.'))
      .mockResolvedValue(sampleMatrix());
    const api = fakeApi(sampleMatrix(), { getMatrix });
    const { result } = renderHook(() => useMatrix(api));
    await waitFor(() => {
      expect(result.current.state).toMatchObject({ status: 'error', error: { kind: 'offline' } });
    });

    act(() => {
      result.current.reload();
    });
    expect(result.current.state.status).toBe('loading');
    await waitFor(() => {
      expect(result.current.state.status).toBe('ready');
    });
  });

  it('wraps a non-ApiError failure so the UI can still explain it', async () => {
    const getMatrix = () => Promise.reject(new Error('boom'));
    const api = fakeApi(sampleMatrix(), { getMatrix });
    const { result } = renderHook(() => useMatrix(api));
    await waitFor(() => {
      expect(result.current.state).toMatchObject({
        status: 'error',
        error: { kind: 'server', message: 'boom' },
      });
    });
  });

  it('keeps the matrix on screen when a rescan fails', async () => {
    const rescan = vi.fn(() => Promise.reject(new ApiError('server', 'Scan failed.')));
    const api = fakeApi(sampleMatrix(), { rescan });
    const { result } = renderHook(() => useMatrix(api));
    await waitFor(() => {
      expect(result.current.state.status).toBe('ready');
    });

    act(() => {
      result.current.rescan();
    });
    expect(result.current.rescanning).toBe(true);
    await waitFor(() => {
      expect(result.current.rescanning).toBe(false);
    });
    expect(result.current.state.status).toBe('ready');
    expect(result.current.rescanError).toMatchObject({ kind: 'server', message: 'Scan failed.' });
  });

  it('clears an old rescan error when the next rescan starts', async () => {
    const rescan = vi
      .fn()
      .mockRejectedValueOnce(new ApiError('server', 'Scan failed.'))
      .mockResolvedValue(sampleMatrix());
    const api = fakeApi(sampleMatrix(), { rescan });
    const { result } = renderHook(() => useMatrix(api));
    await waitFor(() => {
      expect(result.current.state.status).toBe('ready');
    });
    act(() => {
      result.current.rescan();
    });
    await waitFor(() => {
      expect(result.current.rescanError).not.toBeNull();
    });

    act(() => {
      result.current.rescan();
    });
    expect(result.current.rescanError).toBeNull();
    await waitFor(() => {
      expect(result.current.rescanning).toBe(false);
    });
    expect(result.current.rescanError).toBeNull();
  });

  it('keeps the screen and explains it when the refresh after an update fails', async () => {
    let fail = false;
    const getMatrix = vi.fn(() =>
      fail ? Promise.reject(new Error('network')) : Promise.resolve(sampleMatrix()),
    );
    const api = fakeApi(sampleMatrix(), { getMatrix });
    const { result } = renderHook(() => useMatrix(api));
    await waitFor(() => {
      expect(result.current.state.status).toBe('ready');
    });

    fail = true;
    act(() => {
      result.current.refresh();
    });
    await waitFor(() => {
      expect(result.current.rescanError).not.toBeNull();
    });
    expect(result.current.state.status).toBe('ready');
    expect(result.current.rescanError?.message).toBe(t('alert.refreshFailed'));
  });
});

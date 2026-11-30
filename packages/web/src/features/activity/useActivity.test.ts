import { describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { JobEvent } from '@depboard/shared';
import { fakeApi, job, sampleMatrix } from '../../testing/fixtures.js';
import { useActivity } from './useActivity.js';

const running = job({ id: 'j_1', projectId: 'b', status: 'running', exitCode: null });

/** An API whose job streams replay exactly these events. */
function apiStreaming(events: Record<string, JobEvent[]>, jobs = [running]) {
  return fakeApi(sampleMatrix(), {
    listJobs: () => Promise.resolve({ jobs }),
    streamJob: (jobId, onEvent) => {
      for (const event of events[jobId] ?? []) onEvent(event);
      return Promise.resolve();
    },
  });
}

describe('useActivity', () => {
  it('shows earlier updates after a reload and keeps following them', async () => {
    const api = apiStreaming({
      j_1: [
        { type: 'start', job: running },
        { type: 'output', stream: 'stdout', line: 'added 1 package' },
      ],
    });
    const { result } = renderHook(() => useActivity(api, () => undefined));
    await waitFor(() => {
      expect(result.current.jobs[0]?.lines).toEqual([
        { stream: 'stdout', line: 'added 1 package' },
      ]);
    });
    expect(result.current.isBusy('b')).toBe(true);
    expect(result.current.isBusy('a')).toBe(false);
  });

  it('does not double the log when the stream replays it from the start', async () => {
    const out: JobEvent = { type: 'output', stream: 'stdout', line: 'x' };
    const api = apiStreaming({
      j_1: [{ type: 'start', job: running }, out, { type: 'start', job: running }, out],
    });
    const { result } = renderHook(() => useActivity(api, () => undefined));
    await waitFor(() => {
      expect(result.current.jobs[0]?.lines).toHaveLength(1);
    });
  });

  it('keeps only the most recent 2000 lines', async () => {
    const lines: JobEvent[] = Array.from({ length: 2005 }, (_, i) => ({
      type: 'output',
      stream: 'stdout',
      line: `line ${String(i)}`,
    }));
    const api = apiStreaming({ j_1: [{ type: 'start', job: running }, ...lines] });
    const { result } = renderHook(() => useActivity(api, () => undefined));
    await waitFor(() => {
      expect(result.current.jobs[0]?.lines).toHaveLength(2000);
    });
    expect(result.current.jobs[0]?.lines[0]?.line).toBe('line 5');
    expect(result.current.jobs[0]?.lines.at(-1)?.line).toBe('line 2004');
  });

  it('reports a finished update once, with its final state', async () => {
    const done = { ...running, status: 'success' as const, exitCode: 0, durationMs: 1200 };
    const api = apiStreaming({
      j_1: [
        { type: 'start', job: running },
        { type: 'end', job: done },
      ],
    });
    const onFinished = vi.fn();
    const { result } = renderHook(() => useActivity(api, onFinished));
    await waitFor(() => {
      expect(onFinished).toHaveBeenCalledWith(done);
    });
    expect(onFinished).toHaveBeenCalledTimes(1);
    expect(result.current.jobs[0]?.job.status).toBe('success');
    expect(result.current.isBusy('b')).toBe(false);
  });

  it('starts empty when the job history cannot be read', async () => {
    const listJobs = vi.fn(() => Promise.reject(new Error('offline')));
    const api = fakeApi(sampleMatrix(), { listJobs });
    const { result } = renderHook(() => useActivity(api, () => undefined));
    await waitFor(() => {
      expect(listJobs).toHaveBeenCalled();
    });
    expect(result.current.jobs).toEqual([]);
  });

  it('adds a started update to the top, running, with the command it will run', async () => {
    const api = apiStreaming({}, []);
    const { result } = renderHook(() => useActivity(api, () => undefined));
    await act(async () => {
      await result.current.start({ package: 'zod', version: '3.23.0', projectIds: ['b'] });
    });
    expect(result.current.jobs[0]?.job).toMatchObject({
      id: 'j_000000000001',
      projectId: 'b',
      package: 'zod',
      status: 'running',
      command: 'npm install zod@3.23.0 --no-audit --no-fund',
    });
    expect(result.current.isBusy('b')).toBe(true);
  });
});

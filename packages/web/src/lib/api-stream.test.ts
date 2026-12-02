import { describe, expect, it, vi } from 'vitest';
import type { JobEvent, UpdateRequest } from '@depboard/shared';
import { createApiClient, type FetchLike } from './api.js';

const TOKEN = 'a'.repeat(64);

/** A streamed response whose body arrives in exactly these chunks. */
function streamed(chunks: string[]): Response {
  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
      controller.close();
    },
  });
  return new Response(body, { status: 200 });
}

function collect(fetchImpl: FetchLike, jobId = 'job-1') {
  const events: JobEvent[] = [];
  const done = createApiClient(TOKEN, fetchImpl).streamJob(jobId, (e) => events.push(e));
  return { events, done };
}

describe('streamJob', () => {
  it('parses NDJSON events that are split across chunks', async () => {
    const a = { type: 'output', line: 'added 1 package' };
    const b = { type: 'end', status: 'succeeded' };
    const text = `${JSON.stringify(a)}\n${JSON.stringify(b)}\n`;
    const cut = 7;
    const { events, done } = collect(() =>
      Promise.resolve(streamed([text.slice(0, cut), text.slice(cut, 40), text.slice(40)])),
    );
    await done;
    expect(events).toEqual([a, b]);
  });

  it('emits a final event that has no trailing newline and skips blank lines', async () => {
    const a = { type: 'output', line: 'x' };
    const b = { type: 'end', status: 'failed' };
    const { events, done } = collect(() =>
      Promise.resolve(streamed([`\n${JSON.stringify(a)}\n\n`, JSON.stringify(b)])),
    );
    await done;
    expect(events).toEqual([a, b]);
  });

  it('encodes the job id in the stream URL', async () => {
    const fetchImpl = vi.fn<FetchLike>(() => Promise.resolve(streamed([])));
    await collect(fetchImpl, 'a/b c').done;
    expect(fetchImpl).toHaveBeenCalledWith('/api/jobs/a%2Fb%20c/stream', expect.anything());
  });

  it('passes the abort signal through and rethrows the abort instead of reporting "offline"', async () => {
    const controller = new AbortController();
    const abortError = new DOMException('Aborted', 'AbortError');
    const fetchImpl = vi.fn<FetchLike>((_url, init) => {
      expect(init.signal).toBe(controller.signal);
      controller.abort();
      return Promise.reject(abortError);
    });
    const api = createApiClient(TOKEN, fetchImpl);
    await expect(api.streamJob('job-1', () => undefined, controller.signal)).rejects.toBe(
      abortError,
    );
  });
});

describe('update requests', () => {
  it('marks a preview as a dry run and a real update as not', async () => {
    const fetchImpl = vi.fn<FetchLike>(() => Promise.resolve(new Response('{}', { status: 200 })));
    const api = createApiClient(TOKEN, fetchImpl);
    const request: UpdateRequest = { package: 'react', version: 'latest', projectIds: ['p1'] };
    await api.previewUpdate(request);
    await api.startUpdate(request);
    const bodies = fetchImpl.mock.calls.map(
      ([, init]) => JSON.parse(init.body as string) as object,
    );
    expect(bodies[0]).toMatchObject({ dryRun: true });
    expect(bodies[1]).toMatchObject({ dryRun: false });
    for (const [url, init] of fetchImpl.mock.calls) {
      expect(url).toBe('/api/update');
      expect(init.method).toBe('POST');
      expect((init.headers as Record<string, string>)['content-type']).toBe('application/json');
    }
  });
});

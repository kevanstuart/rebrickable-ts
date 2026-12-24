import { vi } from 'vitest';

export interface FakeResponse {
  status?: number;
  body?: unknown;
  headers?: Record<string, string>;
}

/**
 * A `fetch` stand-in that replies with queued responses in order
 * and records each request it receives.
 */
export const createFakeFetch = (...responses: FakeResponse[]) => {
  const queue = [...responses];

  const fetch = vi.fn(async (_input: string | URL | Request, _init?: RequestInit) => {
    const next = queue.shift();
    if (!next) throw new Error('Fake fetch received an unexpected request');

    const status = next.status ?? 200;
    // A 204 response can't carry a body
    const body =
      status === 204
        ? null
        : typeof next.body === 'string'
          ? next.body
          : JSON.stringify(next.body ?? {});
    return new Response(body, { status, headers: next.headers ?? {} });
  });

  const urls = () => fetch.mock.calls.map(([input]) => String(input));
  const headers = (call = 0) => new Headers(fetch.mock.calls[call]?.[1]?.headers);
  const method = (call = 0) => fetch.mock.calls[call]?.[1]?.method;
  const body = (call = 0) => fetch.mock.calls[call]?.[1]?.body;

  return { fetch, urls, headers, method, body };
};

export const page = <T>(results: T[], next: string | null = null) => ({
  count: results.length,
  next,
  previous: null,
  results,
});

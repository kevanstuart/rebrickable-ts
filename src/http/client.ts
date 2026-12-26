import { ENDPOINTS } from '../endpoints';
import type { APIResourceList } from '../models';
import { extractDetail, RebrickableError } from './errors';
import { appendQuery, encodeForm, type QueryParams } from './url';

export const DEFAULT_BASE_URL = 'https://rebrickable.com/api/v3';

/** Largest `page_size` Rebrickable accepts */
export const MAX_PAGE_SIZE = 1000;

/**
 * Query filters that take a single numeric Rebrickable ID. None of them accept
 * lists, and some (`in_theme_id`, `color_id`) silently ignore a bad value and
 * return the whole catalogue, so they're checked before sending.
 */
const NUMERIC_ID_PARAMS = ['theme_id', 'in_theme_id', 'part_cat_id', 'color_id'] as const;

export interface ClientOptions {
  /** Your Rebrickable API key, from https://rebrickable.com/users/:username/settings/#api */
  apiKey: string;
  /** Override the API base URL */
  baseUrl?: string;
  /** Custom `fetch` implementation, e.g. to add caching or for testing */
  fetch?: typeof fetch;
  /**
   * Minimum delay in milliseconds between requests made by this client.
   * Rebrickable allows an average of one request per second.
   * @defaultValue 1000
   */
  minRequestInterval?: number;
  /**
   * How many times to retry a request after a 429 (throttled) response,
   * a whole number from 0. When the retries run out, the request rejects with
   * a `RebrickableError` whose `status` is 429 and `retries` is this limit.
   * @defaultValue 3
   */
  maxRetries?: number;
}

/** Per-call options accepted by every resource method */
export interface CallOptions {
  /** Cancels the request, including any wait for the rate limiter */
  signal?: AbortSignal;
}

export interface RequestOptions extends CallOptions {
  query?: QueryParams;
}

/**
 * A request body. One object is sent as a form, the way Rebrickable takes a
 * single item; an array is sent as JSON, the way it takes several at once.
 */
export type RequestBody = object | readonly object[];

export interface WriteOptions extends RequestOptions {
  body?: RequestBody;
}

interface Payload {
  contentType: string;
  data: string;
}

const sleep = (ms: number, signal?: AbortSignal): Promise<void> =>
  new Promise((resolve, reject) => {
    signal?.throwIfAborted();
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(signal?.reason);
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });

/**
 * Single HTTP client shared by every resource. Owns authentication,
 * URL building, error mapping and rate limiting, so that all requests
 * from one `Rebrickable` instance share the same request budget.
 */
export class HttpClient {
  readonly #apiKey: string;
  readonly #baseUrl: URL;
  readonly #fetch: typeof fetch;
  readonly #minRequestInterval: number;
  readonly #maxRetries: number;
  #nextRequestAt = 0;

  constructor(options: ClientOptions) {
    if (!options.apiKey) throw new TypeError('A Rebrickable API key is required');

    this.#apiKey = options.apiKey;
    this.#baseUrl = new URL(`${(options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, '')}/`);
    this.#fetch = options.fetch ?? globalThis.fetch.bind(globalThis);
    this.#minRequestInterval = options.minRequestInterval ?? 1000;
    this.#maxRetries = options.maxRetries ?? 3;
    if (!Number.isInteger(this.#maxRetries) || this.#maxRetries < 0) {
      throw new RangeError(
        `maxRetries must be a whole number from 0, got ${String(options.maxRetries)}`,
      );
    }
  }

  async get<T>(path: string, options: RequestOptions = {}): Promise<T> {
    return this.#request<T>('GET', this.#resolve(path, options.query), options.signal);
  }

  async post<T>(path: string, options: WriteOptions = {}): Promise<T> {
    return this.#write<T>('POST', path, options);
  }

  async put<T>(path: string, options: WriteOptions = {}): Promise<T> {
    return this.#write<T>('PUT', path, options);
  }

  async patch<T>(path: string, options: WriteOptions = {}): Promise<T> {
    return this.#write<T>('PATCH', path, options);
  }

  /** Rebrickable answers a delete with an empty `204`, so there is nothing to return */
  async delete(path: string, options: RequestOptions = {}): Promise<void> {
    await this.#request('DELETE', this.#resolve(path, options.query), options.signal);
  }

  /**
   * Yields every item of a paginated list endpoint, following `next` links.
   * Any `page` in the query is ignored, and `page_size` defaults to the
   * maximum because it only changes how many requests are made.
   */
  async *paginate<T>(
    path: string,
    options: RequestOptions = {},
  ): AsyncGenerator<T, void, undefined> {
    const { page: _page, ...query }: Record<string, unknown> = { ...options.query };
    query.page_size ??= MAX_PAGE_SIZE;

    let url: URL | undefined = this.#resolve(path, query);

    while (url) {
      const page: APIResourceList<T> = await this.#request('GET', url, options.signal);
      yield* page.results;
      url = page.next ? this.#resolveNext(page.next) : undefined;
    }
  }

  async #write<T>(method: string, path: string, options: WriteOptions): Promise<T> {
    const url = this.#resolve(path, options.query);
    const payload = options.body === undefined ? undefined : toPayload(options.body);
    return this.#request<T>(method, url, options.signal, payload);
  }

  #resolve(path: string, query: QueryParams = {}): URL {
    assertValidQuery(query);
    return appendQuery(new URL(path.replace(/^\/+/, ''), this.#baseUrl), query);
  }

  /** Pagination links are absolute; refuse to send the API key anywhere else. */
  #resolveNext(next: string): URL {
    const url = new URL(next);
    if (url.origin !== this.#baseUrl.origin || !url.pathname.startsWith(this.#baseUrl.pathname)) {
      throw new Error(`Refusing to follow pagination link outside the API base URL: ${next}`);
    }
    return url;
  }

  /**
   * Sends the request, retrying after a 429 up to `maxRetries` times.
   *
   * Retrying a write is safe because a 429 means the request was never acted
   * on. Rebrickable runs on Django REST Framework, which checks rate limits
   * before the request handler runs, and a 429 from Cloudflare never reaches
   * Rebrickable at all. PUT, PATCH and DELETE could be repeated safely anyway,
   * so only POST relies on this.
   */
  async #request<T>(method: string, url: URL, signal?: AbortSignal, payload?: Payload): Promise<T> {
    const headers: Record<string, string> = {
      Accept: 'application/json',
      Authorization: `key ${this.#apiKey}`,
    };
    if (payload) headers['Content-Type'] = payload.contentType;

    for (let attempt = 0; ; attempt++) {
      await this.#throttle(signal);

      const response = await this.#fetch(url, {
        method,
        headers,
        body: payload?.data ?? null,
        signal: signal ?? null,
      });

      const body = await parseBody(response);

      if (response.ok) return body as T;

      if (response.status === 429 && attempt < this.#maxRetries) {
        const delay = retryDelay(response, body) ?? this.#minRequestInterval * 2 ** attempt;
        this.#nextRequestAt = Math.max(this.#nextRequestAt, Date.now() + delay);
        continue;
      }

      const retries = response.status === 429 ? attempt : 0;
      throw new RebrickableError(response.status, redactUserToken(url), body, retries);
    }
  }

  /** Reserves the next request slot synchronously, then waits for it. */
  async #throttle(signal?: AbortSignal): Promise<void> {
    const now = Date.now();
    const startAt = Math.max(now, this.#nextRequestAt);
    this.#nextRequestAt = startAt + this.#minRequestInterval;
    if (startAt > now) await sleep(startAt - now, signal);
  }
}

/** Fail locally rather than sending a request Rebrickable would reject or misread */
const assertValidQuery = (query: QueryParams): void => {
  const values: Record<string, unknown> = { ...query };

  const size = values.page_size;
  if (
    size !== undefined &&
    (typeof size !== 'number' || !Number.isInteger(size) || size < 1 || size > MAX_PAGE_SIZE)
  ) {
    throw new RangeError(
      `page_size must be a whole number from 1 to ${MAX_PAGE_SIZE}, got ${String(size)}`,
    );
  }

  for (const param of NUMERIC_ID_PARAMS) {
    const id = values[param];
    // Negative IDs and 0 are valid, e.g. color -1 is [Unknown] and 0 is Black
    if (id !== undefined && !Number.isInteger(id)) {
      const got = typeof id === 'string' ? `"${id}"` : String(id);
      throw new TypeError(`${param} must be a whole number, got ${got}`);
    }
  }
};

/**
 * The first segment after `/users/` in the user endpoints that carry no token,
 * e.g. `badges` and `_token`. Built from `ENDPOINTS` so a new endpoint is
 * covered without editing this list.
 */
const PUBLIC_USER_SEGMENTS: ReadonlySet<string> = new Set(
  Object.values(ENDPOINTS.USERS)
    .filter((path) => !path.includes(':user_token'))
    .map((path) => path.split('/')[2] ?? ''),
);

/**
 * User paths carry the user token, which works like a password, so it is
 * replaced in the URL an error reports.
 */
const redactUserToken = (url: URL): string => {
  const redacted = new URL(url);
  redacted.pathname = redacted.pathname.replace(/\/users\/([^/]+)\//, (match, segment) =>
    PUBLIC_USER_SEGMENTS.has(segment) ? match : '/users/:user_token/',
  );
  return redacted.toString();
};

const toPayload = (body: RequestBody): Payload =>
  Array.isArray(body)
    ? { contentType: 'application/json', data: JSON.stringify(body) }
    : { contentType: 'application/x-www-form-urlencoded', data: encodeForm(body) };

const parseBody = async (response: Response): Promise<unknown> => {
  const text = await response.text();
  if (!text) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
};

/**
 * Rebrickable throttling responses look like
 * `{ "detail": "Request was throttled. Expected available in 2 seconds." }`
 * and may also carry a standard `Retry-After` header.
 */
const retryDelay = (response: Response, body: unknown): number | undefined => {
  const header = Number(response.headers.get('retry-after'));
  if (header > 0) return header * 1000;

  const match = extractDetail(body)?.match(/available in (\d+(?:\.\d+)?) seconds?/i);
  return match?.[1] ? Number(match[1]) * 1000 : undefined;
};

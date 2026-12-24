import { ENDPOINTS } from '../endpoints';
import type { CallOptions, HttpClient } from '../http/client';
import { buildPath } from '../http/url';
import type { AllPagesInput, APIResourceList, Badge, ListBadgesInput } from '../models';

/**
 * Badges that users can earn on Rebrickable. Public: needs only the API key.
 */
export class BadgesResource {
  readonly #http: HttpClient;

  constructor(http: HttpClient) {
    this.#http = http;
  }

  /** Get one page of badges */
  async list(
    params: ListBadgesInput = {},
    options: CallOptions = {},
  ): Promise<APIResourceList<Badge>> {
    return this.#http.get(ENDPOINTS.USERS.BADGES, { ...options, query: params });
  }

  /**
   * Iterate over every badge, fetching pages as needed.
   * `page_size` defaults to 1000, the maximum, to keep the number of requests low.
   */
  listAll(
    params: AllPagesInput<ListBadgesInput> = {},
    options: CallOptions = {},
  ): AsyncGenerator<Badge> {
    return this.#http.paginate(ENDPOINTS.USERS.BADGES, { ...options, query: params });
  }

  /** Get a single badge by its Rebrickable ID */
  async get(id: number, options: CallOptions = {}): Promise<Badge> {
    return this.#http.get(buildPath(ENDPOINTS.USERS.BADGE_DETAIL, { id }), options);
  }
}

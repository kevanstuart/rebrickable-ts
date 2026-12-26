import { ENDPOINTS } from '../endpoints';
import type { CallOptions, HttpClient } from '../http/client';
import type { UserPath } from '../http/url';
import type { AllPagesInput, APIResourceList, ListUserMinifigsInput, UserMinifig } from '../models';

/**
 * The minifigs in the sets of the user's collection. Read-only: Rebrickable
 * works them out from the user's sets.
 */
export class UserMinifigsResource {
  readonly #http: HttpClient;
  readonly #path: UserPath;

  constructor(http: HttpClient, path: UserPath) {
    this.#http = http;
    this.#path = path;
  }

  /** Get one page of the user's minifigs */
  async list(
    params: ListUserMinifigsInput = {},
    options: CallOptions = {},
  ): Promise<APIResourceList<UserMinifig>> {
    return this.#http.get(this.#path(ENDPOINTS.USERS.MINIFIGS), { ...options, query: params });
  }

  /**
   * Iterate over every minifig in the user's sets, fetching pages as needed.
   * `page_size` defaults to 1000, the maximum, to keep the number of requests low.
   */
  listAll(
    params: AllPagesInput<ListUserMinifigsInput> = {},
    options: CallOptions = {},
  ): AsyncGenerator<UserMinifig> {
    return this.#http.paginate(this.#path(ENDPOINTS.USERS.MINIFIGS), {
      ...options,
      query: params,
    });
  }
}

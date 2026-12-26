import { ENDPOINTS } from '../endpoints';
import type { CallOptions, HttpClient } from '../http/client';
import type {
  AllPagesInput,
  APIResourceList,
  CollectionPart,
  ListCollectionPartsInput,
  ListUserPartsInput,
  UserPart,
} from '../models';
import type { UserPath } from './user-sets';

/** Every loose part in the user's Part Lists. For parts in their sets too, use `me.allParts`. */
export class UserPartsResource {
  readonly #http: HttpClient;
  readonly #path: UserPath;

  constructor(http: HttpClient, path: UserPath) {
    this.#http = http;
    this.#path = path;
  }

  /** Get one page of the parts in the user's Part Lists */
  async list(
    params: ListUserPartsInput = {},
    options: CallOptions = {},
  ): Promise<APIResourceList<UserPart>> {
    return this.#http.get(this.#path(ENDPOINTS.USERS.PARTS), { ...options, query: params });
  }

  /**
   * Iterate over every part in the user's Part Lists, fetching pages as needed.
   * `page_size` defaults to 1000, the maximum, to keep the number of requests low.
   */
  listAll(
    params: AllPagesInput<ListUserPartsInput> = {},
    options: CallOptions = {},
  ): AsyncGenerator<UserPart> {
    return this.#http.paginate(this.#path(ENDPOINTS.USERS.PARTS), { ...options, query: params });
  }
}

/**
 * Every part the user owns: the loose parts in their Part Lists plus the
 * parts of the sets in their Set Lists. Rebrickable warns this is expensive
 * to calculate, so call it sparingly.
 */
export class CollectionPartsResource {
  readonly #http: HttpClient;
  readonly #path: UserPath;

  constructor(http: HttpClient, path: UserPath) {
    this.#http = http;
    this.#path = path;
  }

  /** Get one page of every part the user owns */
  async list(
    params: ListCollectionPartsInput = {},
    options: CallOptions = {},
  ): Promise<APIResourceList<CollectionPart>> {
    return this.#http.get(this.#path(ENDPOINTS.USERS.ALL_PARTS), { ...options, query: params });
  }

  /**
   * Iterate over every part the user owns, fetching pages as needed.
   * `page_size` defaults to 1000, the maximum, to keep the number of requests low.
   */
  listAll(
    params: AllPagesInput<ListCollectionPartsInput> = {},
    options: CallOptions = {},
  ): AsyncGenerator<CollectionPart> {
    return this.#http.paginate(this.#path(ENDPOINTS.USERS.ALL_PARTS), {
      ...options,
      query: params,
    });
  }
}

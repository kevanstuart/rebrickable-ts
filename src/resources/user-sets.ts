import { ENDPOINTS } from '../endpoints';
import type { CallOptions, HttpClient } from '../http/client';
import type { PathParams } from '../http/url';
import type {
  AddedUserSet,
  AddUserSetInput,
  AllPagesInput,
  APIResourceList,
  BatchAddedUserSet,
  ListUserSetsInput,
  UpdateUserSetInput,
  UserSet,
  UserSetQuantity,
} from '../models';

/** Builds a `/users/:user_token/…` path without exposing the token */
export type UserPath = (template: string, params?: PathParams) => string;

/**
 * Every set in the user's collection, merged across their Set Lists.
 * To work with one list, use `me.setLists.sets`.
 */
export class UserSetsResource {
  readonly #http: HttpClient;
  readonly #path: UserPath;

  constructor(http: HttpClient, path: UserPath) {
    this.#http = http;
    this.#path = path;
  }

  /** Get one page of the user's sets. A set in several Set Lists appears once per list. */
  async list(
    params: ListUserSetsInput = {},
    options: CallOptions = {},
  ): Promise<APIResourceList<UserSet>> {
    return this.#http.get(this.#path(ENDPOINTS.USERS.SETS), { ...options, query: params });
  }

  /**
   * Iterate over every set in the user's collection, fetching pages as needed.
   * `page_size` defaults to 1000, the maximum, to keep the number of requests low.
   */
  listAll(
    params: AllPagesInput<ListUserSetsInput> = {},
    options: CallOptions = {},
  ): AsyncGenerator<UserSet> {
    return this.#http.paginate(this.#path(ENDPOINTS.USERS.SETS), { ...options, query: params });
  }

  /** Get one set from the user's collection, e.g. `75034-1` */
  async get(setNum: string, options: CallOptions = {}): Promise<UserSet> {
    return this.#http.get(this.#path(ENDPOINTS.USERS.SET_DETAIL, { set_num: setNum }), options);
  }

  /**
   * Add one set, or several at once, to the user's collection. Sets go into
   * the Default Set List for Imports, or else the first Set List alphabetically.
   *
   * One set rejects with a `RebrickableError` if it can't be added. Several
   * sets resolve with only those added: sets already owned or unknown are skipped.
   */
  add(set: AddUserSetInput, options?: CallOptions): Promise<AddedUserSet>;
  add(sets: readonly AddUserSetInput[], options?: CallOptions): Promise<BatchAddedUserSet[]>;
  async add(
    input: AddUserSetInput | readonly AddUserSetInput[],
    options: CallOptions = {},
  ): Promise<AddedUserSet | BatchAddedUserSet[]> {
    return this.#http.post(this.#path(ENDPOINTS.USERS.SETS), { ...options, body: input });
  }

  /**
   * Set how many of a set the user owns across all Set Lists. Adds the set if
   * it isn't owned yet, and removes it when `quantity` is `0`.
   */
  async update(
    setNum: string,
    params: UpdateUserSetInput,
    options: CallOptions = {},
  ): Promise<UserSetQuantity> {
    return this.#http.put(this.#path(ENDPOINTS.USERS.SET_DETAIL, { set_num: setNum }), {
      ...options,
      body: params,
    });
  }

  /** Remove a set from every one of the user's Set Lists */
  async remove(setNum: string, options: CallOptions = {}): Promise<void> {
    return this.#http.delete(this.#path(ENDPOINTS.USERS.SET_DETAIL, { set_num: setNum }), options);
  }

  /**
   * **Replaces the user's whole collection** with these sets: any set not in
   * the list is removed from every Set List. New sets go into the Default
   * Set List for Imports, which must be chosen in the user's Rebrickable
   * settings, or the request fails with a 404. Resolves with the sets kept or
   * added; unknown sets are skipped.
   *
   * An empty list is rejected, because it would remove every set.
   */
  async sync(
    sets: readonly AddUserSetInput[],
    options: CallOptions = {},
  ): Promise<BatchAddedUserSet[]> {
    if (sets.length === 0) {
      throw new RangeError('sync needs at least one set; an empty list would remove every set');
    }
    return this.#http.post(this.#path(ENDPOINTS.USERS.SETS_SYNC), { ...options, body: sets });
  }
}

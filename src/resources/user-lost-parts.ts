import { ENDPOINTS } from '../endpoints';
import type { CallOptions, HttpClient } from '../http/client';
import type {
  AddLostPartInput,
  AllPagesInput,
  APIResourceList,
  BatchAddedLostPart,
  ListLostPartsInput,
  ListUserMinifigsInput,
  LostPart,
  UserMinifig,
} from '../models';
import type { UserPath } from './user-sets';

/** Parts the user has lost from their sets, which build matches then count as missing */
export class LostPartsResource {
  readonly #http: HttpClient;
  readonly #path: UserPath;

  constructor(http: HttpClient, path: UserPath) {
    this.#http = http;
    this.#path = path;
  }

  /** Get one page of the user's lost parts */
  async list(
    params: ListLostPartsInput = {},
    options: CallOptions = {},
  ): Promise<APIResourceList<LostPart>> {
    return this.#http.get(this.#path(ENDPOINTS.USERS.LOST_PARTS), { ...options, query: params });
  }

  /**
   * Iterate over every lost part, fetching pages as needed.
   * `page_size` defaults to 1000, the maximum, to keep the number of requests low.
   */
  listAll(
    params: AllPagesInput<ListLostPartsInput> = {},
    options: CallOptions = {},
  ): AsyncGenerator<LostPart> {
    return this.#http.paginate(this.#path(ENDPOINTS.USERS.LOST_PARTS), {
      ...options,
      query: params,
    });
  }

  /**
   * Mark one part, or several at once, as lost. Identify each by the
   * `inv_part_id` of its line in a set's inventory, from `rebrickable.sets.parts()`.
   *
   * One part rejects with a `RebrickableError` (status 400) if it's already
   * lost. Several parts resolve with only those added: parts already lost are skipped.
   */
  add(part: AddLostPartInput, options?: CallOptions): Promise<LostPart>;
  add(parts: readonly AddLostPartInput[], options?: CallOptions): Promise<BatchAddedLostPart[]>;
  async add(
    input: AddLostPartInput | readonly AddLostPartInput[],
    options: CallOptions = {},
  ): Promise<LostPart | BatchAddedLostPart[]> {
    return this.#http.post(this.#path(ENDPOINTS.USERS.LOST_PARTS), { ...options, body: input });
  }

  /** Remove a lost part by its `lost_part_id`, e.g. once it's found */
  async remove(lostPartId: number, options: CallOptions = {}): Promise<void> {
    return this.#http.delete(
      this.#path(ENDPOINTS.USERS.LOST_PART_DETAIL, { id: lostPartId }),
      options,
    );
  }
}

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

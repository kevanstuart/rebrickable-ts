import { ENDPOINTS } from '../endpoints';
import type { CallOptions, HttpClient } from '../http/client';
import type {
  AddedUserSet,
  AddUserSetInput,
  AllPagesInput,
  APIResourceList,
  BatchAddedUserSet,
  CreateSetListInput,
  ListSetListsInput,
  SetList,
  SetListSetsInput,
  SetListSetUpdate,
  UpdateSetListInput,
  UpdateSetListSetInput,
  UserSet,
} from '../models';
import type { UserPath } from './user-sets';

/** The sets inside one of the user's Set Lists */
export class SetListSetsResource {
  readonly #http: HttpClient;
  readonly #path: UserPath;

  constructor(http: HttpClient, path: UserPath) {
    this.#http = http;
    this.#path = path;
  }

  /** Get one page of the sets in a Set List */
  async list(
    listId: number,
    params: SetListSetsInput = {},
    options: CallOptions = {},
  ): Promise<APIResourceList<UserSet>> {
    return this.#http.get(this.#path(ENDPOINTS.USERS.SETLIST_SETS, { list_id: listId }), {
      ...options,
      query: params,
    });
  }

  /** Get one set from a Set List, e.g. `75034-1` */
  async get(listId: number, setNum: string, options: CallOptions = {}): Promise<UserSet> {
    return this.#http.get(
      this.#path(ENDPOINTS.USERS.SETLIST_SET_DETAIL, { list_id: listId, set_num: setNum }),
      options,
    );
  }

  /**
   * Add one set, or several at once, to a Set List.
   *
   * One set rejects with a `RebrickableError` (status 400) if it's already in
   * the list. Several sets resolve with only those added: sets already in the
   * list or unknown are skipped.
   */
  add(listId: number, set: AddUserSetInput, options?: CallOptions): Promise<AddedUserSet>;
  add(
    listId: number,
    sets: readonly AddUserSetInput[],
    options?: CallOptions,
  ): Promise<BatchAddedUserSet[]>;
  async add(
    listId: number,
    input: AddUserSetInput | readonly AddUserSetInput[],
    options: CallOptions = {},
  ): Promise<AddedUserSet | BatchAddedUserSet[]> {
    return this.#http.post(this.#path(ENDPOINTS.USERS.SETLIST_SETS, { list_id: listId }), {
      ...options,
      body: input,
    });
  }

  /** Change a set's quantity or spares setting in a Set List */
  async update(
    listId: number,
    setNum: string,
    params: UpdateSetListSetInput,
    options: CallOptions = {},
  ): Promise<SetListSetUpdate> {
    return this.#http.patch(
      this.#path(ENDPOINTS.USERS.SETLIST_SET_DETAIL, { list_id: listId, set_num: setNum }),
      { ...options, body: params },
    );
  }

  /** Remove a set from a Set List */
  async remove(listId: number, setNum: string, options: CallOptions = {}): Promise<void> {
    return this.#http.delete(
      this.#path(ENDPOINTS.USERS.SETLIST_SET_DETAIL, { list_id: listId, set_num: setNum }),
      options,
    );
  }
}

/** The user's Set Lists, which group the sets in their collection */
export class SetListsResource {
  readonly #http: HttpClient;
  readonly #path: UserPath;
  /** The sets inside a Set List */
  readonly sets: SetListSetsResource;

  constructor(http: HttpClient, path: UserPath) {
    this.#http = http;
    this.#path = path;
    this.sets = new SetListSetsResource(http, path);
  }

  /** Get one page of the user's Set Lists */
  async list(
    params: ListSetListsInput = {},
    options: CallOptions = {},
  ): Promise<APIResourceList<SetList>> {
    return this.#http.get(this.#path(ENDPOINTS.USERS.SETLISTS), { ...options, query: params });
  }

  /**
   * Iterate over every Set List, fetching pages as needed.
   * `page_size` defaults to 1000, the maximum, to keep the number of requests low.
   */
  listAll(
    params: AllPagesInput<ListSetListsInput> = {},
    options: CallOptions = {},
  ): AsyncGenerator<SetList> {
    return this.#http.paginate(this.#path(ENDPOINTS.USERS.SETLISTS), { ...options, query: params });
  }

  /** Get one Set List by its ID */
  async get(listId: number, options: CallOptions = {}): Promise<SetList> {
    return this.#http.get(this.#path(ENDPOINTS.USERS.SETLIST_DETAIL, { list_id: listId }), options);
  }

  /** Create a Set List */
  async create(params: CreateSetListInput, options: CallOptions = {}): Promise<SetList> {
    return this.#http.post(this.#path(ENDPOINTS.USERS.SETLISTS), { ...options, body: params });
  }

  /** Rename a Set List or change whether it counts towards build matches */
  async update(
    listId: number,
    params: UpdateSetListInput,
    options: CallOptions = {},
  ): Promise<SetList> {
    return this.#http.patch(this.#path(ENDPOINTS.USERS.SETLIST_DETAIL, { list_id: listId }), {
      ...options,
      body: params,
    });
  }

  /** Delete a Set List **and every set in it** */
  async delete(listId: number, options: CallOptions = {}): Promise<void> {
    return this.#http.delete(
      this.#path(ENDPOINTS.USERS.SETLIST_DETAIL, { list_id: listId }),
      options,
    );
  }
}

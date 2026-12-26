import { ENDPOINTS } from '../endpoints';
import type { CallOptions, HttpClient } from '../http/client';
import type { UserPath } from '../http/url';
import type {
  AddedUserPart,
  AddUserPartInput,
  AllPagesInput,
  APIResourceList,
  CreatePartListInput,
  ListPartListsInput,
  PartDetails,
  PartList,
  PartListPartsInput,
  UpdatePartListInput,
  UpdateUserPartInput,
  UserPart,
  UserPartQuantity,
  WithDetails,
} from '../models';

/** The parts inside one of the user's Part Lists */
export class PartListPartsResource {
  readonly #http: HttpClient;
  readonly #path: UserPath;

  constructor(http: HttpClient, path: UserPath) {
    this.#http = http;
    this.#path = path;
  }

  /**
   * Get one page of the parts in a Part List. Pass `inc_part_details: true`
   * to get each part's full details.
   */
  list(
    listId: number,
    params: WithDetails<PartListPartsInput>,
    options?: CallOptions,
  ): Promise<APIResourceList<UserPart<PartDetails>>>;
  list(
    listId: number,
    params?: PartListPartsInput,
    options?: CallOptions,
  ): Promise<APIResourceList<UserPart>>;
  async list(
    listId: number,
    params: PartListPartsInput = {},
    options: CallOptions = {},
  ): Promise<APIResourceList<UserPart>> {
    return this.#http.get(this.#path(ENDPOINTS.USERS.PARTLIST_PARTS, { list_id: listId }), {
      ...options,
      query: params,
    });
  }

  /** Get one part in one color from a Part List, e.g. `('3001', 4)` for a red 2 x 4 brick */
  async get(
    listId: number,
    partNum: string,
    colorId: number,
    options: CallOptions = {},
  ): Promise<UserPart> {
    return this.#http.get(this.#detail(listId, partNum, colorId), options);
  }

  /**
   * Add one part, or several at once, to a Part List.
   *
   * One part rejects with a `RebrickableError` if it can't be added: 400 if
   * it's already in the list, 404 if the part is unknown. Several parts
   * resolve with only those added: parts already in the list or unknown are skipped.
   */
  add(listId: number, part: AddUserPartInput, options?: CallOptions): Promise<AddedUserPart>;
  add(
    listId: number,
    parts: readonly AddUserPartInput[],
    options?: CallOptions,
  ): Promise<AddedUserPart[]>;
  async add(
    listId: number,
    input: AddUserPartInput | readonly AddUserPartInput[],
    options: CallOptions = {},
  ): Promise<AddedUserPart | AddedUserPart[]> {
    return this.#http.post(this.#path(ENDPOINTS.USERS.PARTLIST_PARTS, { list_id: listId }), {
      ...options,
      body: input,
    });
  }

  /** Change how many of a part, in one color, a Part List holds */
  async update(
    listId: number,
    partNum: string,
    colorId: number,
    params: UpdateUserPartInput,
    options: CallOptions = {},
  ): Promise<UserPartQuantity> {
    return this.#http.put(this.#detail(listId, partNum, colorId), { ...options, body: params });
  }

  /** Remove a part, in one color, from a Part List */
  async remove(
    listId: number,
    partNum: string,
    colorId: number,
    options: CallOptions = {},
  ): Promise<void> {
    return this.#http.delete(this.#detail(listId, partNum, colorId), options);
  }

  #detail(listId: number, partNum: string, colorId: number): string {
    return this.#path(ENDPOINTS.USERS.PARTLIST_PART_DETAIL, {
      list_id: listId,
      part_num: partNum,
      color_id: colorId,
    });
  }
}

/** The user's Part Lists, which hold loose parts not counted in their sets */
export class PartListsResource {
  readonly #http: HttpClient;
  readonly #path: UserPath;
  /** The parts inside a Part List */
  readonly parts: PartListPartsResource;

  constructor(http: HttpClient, path: UserPath) {
    this.#http = http;
    this.#path = path;
    this.parts = new PartListPartsResource(http, path);
  }

  /** Get one page of the user's Part Lists */
  async list(
    params: ListPartListsInput = {},
    options: CallOptions = {},
  ): Promise<APIResourceList<PartList>> {
    return this.#http.get(this.#path(ENDPOINTS.USERS.PARTLISTS), { ...options, query: params });
  }

  /**
   * Iterate over every Part List, fetching pages as needed.
   * `page_size` defaults to 1000, the maximum, to keep the number of requests low.
   */
  listAll(
    params: AllPagesInput<ListPartListsInput> = {},
    options: CallOptions = {},
  ): AsyncGenerator<PartList> {
    return this.#http.paginate(this.#path(ENDPOINTS.USERS.PARTLISTS), {
      ...options,
      query: params,
    });
  }

  /** Get one Part List by its ID */
  async get(listId: number, options: CallOptions = {}): Promise<PartList> {
    return this.#http.get(
      this.#path(ENDPOINTS.USERS.PARTLIST_DETAIL, { list_id: listId }),
      options,
    );
  }

  /** Create a Part List */
  async create(params: CreatePartListInput, options: CallOptions = {}): Promise<PartList> {
    return this.#http.post(this.#path(ENDPOINTS.USERS.PARTLISTS), { ...options, body: params });
  }

  /** Rename a Part List or change whether it counts towards build matches */
  async update(
    listId: number,
    params: UpdatePartListInput,
    options: CallOptions = {},
  ): Promise<PartList> {
    return this.#http.patch(this.#path(ENDPOINTS.USERS.PARTLIST_DETAIL, { list_id: listId }), {
      ...options,
      body: params,
    });
  }

  /** Delete a Part List **and every part in it** */
  async delete(listId: number, options: CallOptions = {}): Promise<void> {
    return this.#http.delete(
      this.#path(ENDPOINTS.USERS.PARTLIST_DETAIL, { list_id: listId }),
      options,
    );
  }
}

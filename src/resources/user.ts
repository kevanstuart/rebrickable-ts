import { ENDPOINTS } from '../endpoints';
import type { CallOptions, HttpClient } from '../http/client';
import { buildPath, type PathParams, type UserPath } from '../http/url';
import type { SetBuild, UserProfile } from '../models';
import { LostPartsResource } from './user-lost-parts';
import { UserMinifigsResource } from './user-minifigs';
import { PartListsResource } from './user-part-lists';
import { CollectionPartsResource, UserPartsResource } from './user-parts';
import { SetListsResource } from './user-set-lists';
import { UserSetsResource } from './user-sets';

/**
 * One Rebrickable user's account, reached with their user token.
 * Get one from `rebrickable.login()` or `rebrickable.user()`.
 */
export class UserResource {
  readonly #http: HttpClient;
  readonly #token: string;
  /** Every set in the user's collection, across all their Set Lists */
  readonly sets: UserSetsResource;
  /** The user's Set Lists and the sets in each */
  readonly setLists: SetListsResource;
  /** Every loose part in the user's Part Lists */
  readonly parts: UserPartsResource;
  /** The user's Part Lists and the parts in each */
  readonly partLists: PartListsResource;
  /** Every part the user owns, including the parts of their sets. Expensive: call sparingly. */
  readonly allParts: CollectionPartsResource;
  /** Parts the user has lost from their sets */
  readonly lostParts: LostPartsResource;
  /** The minifigs in the user's sets */
  readonly minifigs: UserMinifigsResource;

  constructor(http: HttpClient, token: string) {
    if (!token) throw new TypeError('A Rebrickable user token is required');

    this.#http = http;
    this.#token = token;

    const path: UserPath = (template, params) => this.#path(template, params);
    this.sets = new UserSetsResource(http, path);
    this.setLists = new SetListsResource(http, path);
    this.parts = new UserPartsResource(http, path);
    this.partLists = new PartListsResource(http, path);
    this.allParts = new CollectionPartsResource(http, path);
    this.lostParts = new LostPartsResource(http, path);
    this.minifigs = new UserMinifigsResource(http, path);
  }

  /**
   * The user token, to store and reuse with `rebrickable.user()` instead of
   * logging in again. Treat it like a password.
   */
  get token(): string {
    return this.#token;
  }

  /** The user's profile, reward points and collection totals */
  async profile(options: CallOptions = {}): Promise<UserProfile> {
    return this.#http.get(this.#path(ENDPOINTS.USERS.PROFILE), options);
  }

  /**
   * How many parts the user needs to build a set, e.g. `75034-1`, using
   * their default Build Settings and their collection of sets and parts.
   */
  async build(setNum: string, options: CallOptions = {}): Promise<SetBuild> {
    return this.#http.get(this.#path(ENDPOINTS.USERS.BUILD, { set_num: setNum }), options);
  }

  #path(template: string, params: PathParams = {}): string {
    return buildPath(template, { ...params, user_token: this.#token });
  }
}

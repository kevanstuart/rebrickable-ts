import { ENDPOINTS } from './endpoints';
import { type CallOptions, type ClientOptions, HttpClient } from './http/client';
import type { UserToken } from './models';
import { BadgesResource } from './resources/badges';
import { ColorsResource } from './resources/colors';
import { ElementsResource } from './resources/elements';
import { MinifigsResource } from './resources/minifigs';
import { PartCategoriesResource } from './resources/part-categories';
import { PartsResource } from './resources/parts';
import { SetsResource } from './resources/sets';
import { ThemesResource } from './resources/themes';
import { UserResource } from './resources/user';

/**
 * Entry point for the Rebrickable API.
 *
 * @example
 * ```ts
 * const rebrickable = new Rebrickable({ apiKey: 'your-api-key' });
 * const set = await rebrickable.sets.get('75034-1');
 * ```
 */
export class Rebrickable {
  readonly badges: BadgesResource;
  readonly colors: ColorsResource;
  readonly elements: ElementsResource;
  readonly minifigs: MinifigsResource;
  readonly partCategories: PartCategoriesResource;
  readonly parts: PartsResource;
  readonly sets: SetsResource;
  readonly themes: ThemesResource;
  readonly #http: HttpClient;

  constructor(options: ClientOptions) {
    const http = new HttpClient(options);
    this.#http = http;

    this.badges = new BadgesResource(http);
    this.colors = new ColorsResource(http);
    this.elements = new ElementsResource(http);
    this.minifigs = new MinifigsResource(http);
    this.partCategories = new PartCategoriesResource(http);
    this.parts = new PartsResource(http);
    this.sets = new SetsResource(http);
    this.themes = new ThemesResource(http);
  }

  /**
   * Logs in as a Rebrickable user and returns their account.
   * `username` can also be the account's email address.
   * Rejects with a `RebrickableError` (status 403) if the credentials are wrong.
   *
   * @example
   * ```ts
   * const me = await rebrickable.login('username', 'password');
   * const profile = await me.profile();
   * ```
   */
  async login(
    username: string,
    password: string,
    options: CallOptions = {},
  ): Promise<UserResource> {
    if (!username || !password) throw new TypeError('A username and password are required');

    const { user_token } = await this.#http.post<UserToken>(ENDPOINTS.USERS.TOKEN, {
      ...options,
      body: { username, password },
    });
    return new UserResource(this.#http, user_token);
  }

  /**
   * A user's account from a token saved earlier from `login()`, without
   * logging in again. A token can stop working, for example after the user
   * logs out of the Rebrickable website; requests then reject with a 404
   * ("No UserProfile matches the given query."), and `login()` gets a new one.
   */
  user(token: string): UserResource {
    return new UserResource(this.#http, token);
  }
}

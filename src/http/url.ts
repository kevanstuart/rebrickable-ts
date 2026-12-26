/**
 * Query parameters as a plain object. Values are typed by each resource's
 * input interface; `undefined` values are skipped.
 */
export type QueryParams = object;
export type PathParams = Readonly<Record<string, string | number>>;

/** Builds a `/users/:user_token/…` path without exposing the token */
export type UserPath = (template: string, params?: PathParams) => string;

/**
 * Fills `:name` placeholders in an endpoint template with URL-encoded values.
 * Throws if a placeholder has no value, so a missing identifier never silently
 * turns a detail request into a list request.
 */
export const buildPath = (template: string, params: PathParams = {}): string =>
  template.replace(/:(\w+)/g, (_, name: string) => {
    const value = params[name];

    if (value === undefined || value === '') {
      throw new TypeError(`Missing value for path parameter "${name}" in ${template}`);
    }

    return encodeURIComponent(String(value));
  });

/**
 * Appends query parameters to a URL, skipping `undefined` values.
 * Booleans are flags in the Rebrickable API: `true` is sent as `1`
 * and `false` is left out.
 */
export const appendQuery = (url: URL, query: QueryParams = {}): URL => {
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === false) continue;

    if (value === true) {
      url.searchParams.set(key, '1');
      continue;
    }

    if (typeof value !== 'string' && typeof value !== 'number') {
      throw new TypeError(`Unsupported value for query parameter "${key}"`);
    }

    url.searchParams.set(key, String(value));
  }

  return url;
};

/**
 * Encodes an object as a form body, skipping `undefined` values. Unlike query
 * flags, `false` is sent, because leaving a field out of a form can mean
 * "leave it unchanged" rather than "turn it off".
 */
export const encodeForm = (body: object): string => {
  const form = new URLSearchParams();

  for (const [key, value] of Object.entries(body)) {
    if (value === undefined) continue;

    if (typeof value !== 'string' && typeof value !== 'number' && typeof value !== 'boolean') {
      throw new TypeError(`Unsupported value for form field "${key}"`);
    }

    form.set(key, String(value));
  }

  return form.toString();
};

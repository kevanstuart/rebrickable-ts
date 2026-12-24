/** Response from `POST /users/_token/` */
export interface UserToken {
  /** Identifies the user in every `/users/{user_token}/` request. Treat it like a password. */
  user_token: string;
}

export interface UserRewards {
  points: number;
  level: number;
  /** Badges the user has earned. Typed loosely until a captured response includes one. */
  badges: unknown[];
}

/** Totals across the user's LEGO collection */
export interface UserCollectionStats {
  total_sets: number;
  total_loose_parts: number;
  total_set_parts: number;
  lost_set_parts: number;
  all_parts: number;
  total_figs: number;
  /** True while Rebrickable is still recalculating these totals */
  is_stale: boolean;
}

export interface UserProfile {
  user_id: number;
  username: string;
  email: string;
  /** ISO 8601 timestamp */
  last_activity: string;
  last_ip: string;
  location: string | null;
  rewards: UserRewards;
  lego: UserCollectionStats;
  avatar_img: string | null;
}

/** The user's default Build Settings, used to calculate a build match */
export interface BuildOptions {
  ignore_print: boolean;
  ignore_mold: boolean;
  ignore_altp: boolean;
  ignore_minifigs: boolean;
  ignore_non_lego: boolean;
  sort_by: number;
  color: number;
  theme: number | null;
  min_parts: number;
  max_parts: number;
  min_year: number;
  max_year: number;
  added_days_ago: number;
  inc_official: boolean;
  inc_custom: boolean;
  inc_bmodels: boolean;
  inc_accessory: boolean;
  inc_premium: boolean;
  inc_alts: boolean;
  inc_owned: boolean;
}

/** How much of a set the user can build from their collection */
export interface SetBuild {
  /** Rebrickable user ID */
  user: number;
  /** ID of the set's inventory */
  inventory: number;
  user_list: number | null;
  /** Percentage of the set's parts the user owns, from 0 to 100 */
  pct_owned: number;
  num_missing: number;
  num_ignored: number;
  num_owned_less_ignored: number;
  total_parts: number;
  total_parts_less_ignored: number;
  build_options: BuildOptions;
}

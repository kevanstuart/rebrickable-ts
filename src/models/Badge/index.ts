import type { OrderingParameters, PaginationParameters } from '../Common';

/**
 * A badge Rebrickable awards for activity on the site. Each level of a badge
 * is its own entry, sharing a `code` and `name`.
 */
export interface Badge {
  /** Rebrickable badge ID */
  id: number;
  /** Groups the levels of one badge, e.g. `MOC` */
  code: string;
  /** Level within the badge, starting at 1 */
  level: number;
  name: string;
  /** How to earn this level */
  descr: string;
}

export interface ListBadgesInput extends PaginationParameters, OrderingParameters {}

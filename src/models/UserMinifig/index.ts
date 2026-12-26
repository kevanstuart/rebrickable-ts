import type { OrderingParameters, PaginationParameters } from '../Common';
import type { Minifig } from '../Minifig';

/** A minifig in the sets of the user's collection */
export interface UserMinifig {
  quantity: number;
  minifig: Minifig;
}

export interface ListUserMinifigsInput extends PaginationParameters, OrderingParameters {
  /** Only this minifig, e.g. `fig-002520` */
  fig_set_num?: string;
  search?: string;
}

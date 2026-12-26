import type { OrderingParameters, PaginationParameters } from '../Common';
import type { Minifig } from '../Minifig';
import type { SetPart } from '../Set';

/** A part the user has lost from one of their sets */
export interface LostPart {
  /** Identifies the lost part, e.g. to remove it */
  lost_part_id: number;
  lost_quantity: number;
  /** The inventory line of the set it was lost from */
  inv_part: SetPart;
}

/**
 * A lost part as confirmed by a batch add. Rebrickable echoes back only the
 * fields that were sent, so only `inv_part_id` is certain.
 */
export interface BatchAddedLostPart {
  inv_part_id: number;
  lost_quantity?: number;
}

export interface ListLostPartsInput extends PaginationParameters, OrderingParameters {}

export interface AddLostPartInput {
  /**
   * The `inv_part_id` of the part's line in a set's inventory, from
   * `rebrickable.sets.parts()`. Rebrickable doesn't check that the user owns the set.
   */
  inv_part_id: number;
  /** @defaultValue 1 */
  lost_quantity?: number;
}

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

import { Ledger } from './Ledger';
import { Market } from '../models/Market';
import { AgentRegistry } from './AgentRegistry';

/**
 * The context a Phase receives when it runs. Phases should treat this object
 * as read-only in structure — they may move money on the `ledger`, mutate
 * agents via the `agents` registry, and trade on the `market`, but they should
 * not replace the references themselves.
 */
export interface SimulationContext {
  /** The current period (1-based; step 1 runs with `period === 1`). */
  readonly period: number;
  readonly ledger: Ledger;
  readonly market: Market;
  readonly agents: AgentRegistry;
  /** Source of randomness for the simulation — defaults to `Math.random`. */
  readonly rng: () => number;
}

/**
 * A single phase of the economic cycle. `Economy.step` runs an ordered list of
 * phases in sequence per period. New behaviour (UBI, tax reform, monetary
 * policy, etc.) is added by inserting a new Phase into the list — no edits to
 * `Economy.step` required.
 */
export interface Phase {
  /** Human-readable identifier. Used for logging and debugging. */
  readonly name: string;
  execute(ctx: SimulationContext): void;
}

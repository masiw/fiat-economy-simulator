/**
 * An `Agent` is any actor in the simulation that owns a ledger account and
 * participates in simulation phases. Concrete agents (Person, Firm, Government,
 * CommercialBank, CentralBank, and any future types) implement this interface
 * and register themselves with the Economy's `AgentRegistry`. Phases then
 * retrieve the agents they care about by `kind`, so that `Economy.step` itself
 * does not need to know about specific agent types.
 *
 * Extensibility: to add a new actor type (e.g. a pension fund, a foreign
 * sector, a rating agency), create a new class implementing this interface
 * with a fresh `kind` string, then write phases that look it up via
 * `agents.byKind(...)`.
 */
export interface Agent {
  readonly id: string;
  readonly accountId: string;
  readonly kind: string;
  readonly name: string;
  /** Reset any per-period flow counters held by the agent. */
  resetPeriodCounters(): void;
}

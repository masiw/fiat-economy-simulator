import { Agent } from './Agent';

/**
 * Holds every agent in the simulation and supports lookup by id or by kind.
 * Phases retrieve the agents they care about via `byKind` so the Economy does
 * not need to hard-code knowledge of which agent types participate in which
 * phase.
 */
export class AgentRegistry {
  private agents: Agent[] = [];
  private byIdMap: Map<string, Agent> = new Map();
  private byKindMap: Map<string, Agent[]> = new Map();

  add(agent: Agent): void {
    if (this.byIdMap.has(agent.id)) {
      throw new Error(`Agent ${agent.id} is already registered`);
    }
    this.agents.push(agent);
    this.byIdMap.set(agent.id, agent);
    const kindList = this.byKindMap.get(agent.kind) ?? [];
    kindList.push(agent);
    this.byKindMap.set(agent.kind, kindList);
  }

  /** All registered agents, in insertion order. Returns a shallow copy. */
  all(): Agent[] {
    return this.agents.slice();
  }

  /** All agents of a given kind. Returns a shallow copy. */
  byKind<T extends Agent = Agent>(kind: string): T[] {
    const list = this.byKindMap.get(kind);
    return list ? (list.slice() as T[]) : [];
  }

  byId<T extends Agent = Agent>(id: string): T | undefined {
    return this.byIdMap.get(id) as T | undefined;
  }

  /** First agent registered with the given kind, or undefined if none. */
  first<T extends Agent = Agent>(kind: string): T | undefined {
    const list = this.byKindMap.get(kind);
    return list && list.length > 0 ? (list[0] as T) : undefined;
  }

  /** Number of agents of a given kind. */
  countByKind(kind: string): number {
    return this.byKindMap.get(kind)?.length ?? 0;
  }
}

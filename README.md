# Fiat Economy Simulator

A step-based, agent-based fiat economy simulation written in TypeScript. Features a pluggable phase pipeline, a conservation-preserving double-entry ledger, and a Chart.js dashboard served via Express.

## Overview

The simulator models a simplified fiat economy with:

- **Central Bank** – controls monetary policy via a simplified Taylor rule, adjusts the base interest rate
- **Commercial Banks** – accept deposits, pay interest, maintain reserves, issue loans
- **Government** – collects taxes (income & corporate), spends on social transfers, issues bonds
- **Market** – hosts products with supply/demand-driven price discovery, bounded price adjustments
- **Firms** – hire/fire employees based on profitability, produce goods, pay wages and taxes
- **People** – earn wages, pay taxes, consume products, deposit savings at banks

All money flows pass through a double-entry **Ledger** that enforces conservation of money — the only operations that create or destroy money are central bank `mint` / `burn`. This makes it trivial to verify the simulation's economic consistency.

The economy advances in discrete periods via a `step()` call. Each step runs a configurable pipeline of **Phases**:

1. Reset period counters
2. Monetary policy (Taylor rule adjusts interest rates)
3. Production (firms produce goods)
4. Wage payment (firms pay employees)
5. Income tax collection
6. Consumption (people buy products from firms)
7. Corporate tax collection
8. Government spending (redistributed to people)
9. Bank deposits (people save excess cash)
10. Bank interest (banks pay deposit interest)
11. Employment dynamics (firms hire/fire based on profit & cash)
12. Market adjustment (prices adjust, period flows reset)

## Requirements

- Node.js 18+
- npm 8+

## Installation

```bash
npm install
```

## Running

### Development (auto-reload)

```bash
npm run dev
```

### Production

```bash
npm run build
npm start
```

The server starts on port `3000` by default (override with `PORT` environment variable).

Open `http://localhost:3000` in a browser to access the **dashboard** with live Chart.js charts for GDP, inflation, unemployment, wages, government deficit, and bank deposits/loans.

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/` | Interactive Chart.js dashboard |
| `GET` | `/api/state` | Full current economy state |
| `POST` | `/api/step` | Advance simulation (optional `{ count: N }`) |
| `POST` | `/api/reset` | Reset simulation (optional scenario or config) |
| `GET` | `/api/history` | Economic statistics history |
| `GET` | `/api/scenarios` | List available scenario presets |

### Example Usage

```bash
# Get current state
curl http://localhost:3000/api/state

# Run one simulation step
curl -X POST http://localhost:3000/api/step

# Run 50 steps at once
curl -X POST http://localhost:3000/api/step \
  -H "Content-Type: application/json" \
  -d '{"count": 50}'

# Reset with a scenario preset
curl -X POST http://localhost:3000/api/reset \
  -H "Content-Type: application/json" \
  -d '{"scenario": "recession"}'

# Reset with custom config
curl -X POST http://localhost:3000/api/reset \
  -H "Content-Type: application/json" \
  -d '{"numPeople": 20, "numFirms": 5, "baseInterestRate": 0.03}'

# List available scenarios
curl http://localhost:3000/api/scenarios

# Get historical stats
curl http://localhost:3000/api/history
```

### Scenarios

| Key | Name | Description |
|-----|------|-------------|
| `default` | Default | Balanced economy with moderate parameters |
| `recession` | Recession | Low money supply, high taxes, few firms |
| `boom` | Economic Boom | High money supply, low taxes, many firms |
| `highInflation` | High Inflation | Excessive money supply, low interest rates |
| `smallEconomy` | Small Economy | Tiny economy for quick testing |

### Configuration Options

| Field | Default | Description |
|-------|---------|-------------|
| `centralBankName` | `"Central Bank"` | Name of the central bank |
| `initialMoneySupply` | `1000000` | Initial money supply |
| `baseInterestRate` | `0.05` | Base interest rate (5%) |
| `governmentName` | `"Federal Government"` | Name of the government |
| `initialTreasury` | `100000` | Initial government treasury |
| `incomeTaxRate` | `0.2` | Income tax rate (20%) |
| `corporateTaxRate` | `0.25` | Corporate tax rate (25%) |
| `numPeople` | `10` | Number of person agents |
| `numFirms` | `3` | Number of firm agents |
| `numBanks` | `2` | Number of commercial banks |
| `phases` | `defaultPhases()` | Custom phase pipeline |
| `rng` | `Math.random` | Injectable RNG for deterministic runs |

## Extensibility

The simulation is designed to be extended without modifying core code:

### Custom Phases

```typescript
import { Phase, SimulationContext } from './simulation/Phase';
import { Person } from './models/Person';
import { Government } from './models/Government';
import { defaultPhases } from './simulation/phases';
import { Economy } from './simulation/Economy';

const universalBasicIncome: Phase = {
  name: 'ubi',
  execute: (ctx: SimulationContext) => {
    const gov = ctx.agents.first<Government>(Government.KIND);
    if (!gov) return;
    for (const person of ctx.agents.byKind<Person>(Person.KIND)) {
      gov.spend(person.accountId, 100);
    }
  },
};

const economy = new Economy({
  phases: [...defaultPhases(), universalBasicIncome],
});
```

### Deterministic Runs

```typescript
import { createSeededRng } from './simulation/rng';

const economy = new Economy({ rng: createSeededRng(42) });
```

### Custom Agents

Implement the `Agent` interface, register with the `AgentRegistry`, and write phases that find your agent via `ctx.agents.byKind(...)`.

## Project Structure

```
src/
├── index.ts                  # Entry point
├── server.ts                 # Express server, REST API & dashboard
├── models/
│   ├── CentralBank.ts        # Central bank (implements Agent)
│   ├── CommercialBank.ts     # Commercial bank (implements Agent)
│   ├── Government.ts         # Government (implements Agent)
│   ├── Product.ts            # Product/good model
│   ├── Market.ts             # Market & transaction log
│   ├── Person.ts             # Individual person (implements Agent)
│   └── Firm.ts               # Business firm (implements Agent)
├── simulation/
│   ├── Agent.ts              # Agent interface
│   ├── AgentRegistry.ts      # Agent registry with typed lookups
│   ├── Economy.ts            # Main simulation coordinator
│   ├── Ledger.ts             # Double-entry conservation ledger
│   ├── Phase.ts              # Phase interface & SimulationContext
│   ├── phases.ts             # All default phase implementations
│   ├── rng.ts                # Seedable PRNG (mulberry32)
│   └── Scenario.ts           # Scenario presets
└── tests/
    ├── CentralBank.test.ts
    ├── CommercialBank.test.ts
    ├── Economy.test.ts
    ├── Government.test.ts
    ├── Ledger.test.ts
    ├── Phases.test.ts
    ├── rng.test.ts
    └── Scenario.test.ts
```

## Testing

```bash
npm test
```

## Building

```bash
npm run build
```

Output goes to the `dist/` directory.

## Economic Statistics

Each simulation step records:

- **GDP** – total firm revenue for the period
- **Employment** – number of employed persons and unemployment rate
- **Average Wage** – mean wage across all persons
- **Inflation** – period-over-period price level change
- **Money Supply** – central bank money supply
- **Total Ledger Balance** – conservation check (should stay constant in normal operation)
- **Government Deficit** – period spending minus tax revenue
- **Bank Deposits / Loans** – aggregate commercial bank balance sheet items

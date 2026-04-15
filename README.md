# Fiat Economy Simulator

A step-based fiat economy simulation written in TypeScript and served as a Node.js/Express application.

## Overview

The simulator models a simplified fiat economy with:

- **Central Bank** – controls monetary policy, base interest rate, and money supply
- **Commercial Banks** – accept deposits, issue loans, maintain reserves
- **Government** – collects taxes (income & corporate), spends on public goods, issues bonds
- **Market** – hosts products with supply/demand-driven price discovery
- **Firms** – hire employees, produce goods, pay wages and taxes
- **People** – earn wages, pay taxes, consume products, deposit savings

The economy advances in discrete periods via a `step()` call. Each step runs the full economic cycle: production → wages → taxes → consumption → government spending → price adjustment.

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

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/` | HTML overview page |
| `GET` | `/api/state` | Full current economy state |
| `POST` | `/api/step` | Advance simulation one period |
| `POST` | `/api/reset` | Reset simulation (optional config body) |
| `GET` | `/api/history` | Economic statistics history |

### Example Usage

```bash
# Get current state
curl http://localhost:3000/api/state

# Run one simulation step
curl -X POST http://localhost:3000/api/step

# Reset with custom config
curl -X POST http://localhost:3000/api/reset \
  -H "Content-Type: application/json" \
  -d '{"numPeople": 20, "numFirms": 5, "baseInterestRate": 0.03}'

# Get historical stats
curl http://localhost:3000/api/history
```

### Reset Configuration Options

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

## Project Structure

```
src/
├── index.ts                  # Entry point
├── server.ts                 # Express HTTP server & API routes
├── models/
│   ├── CentralBank.ts        # Central bank model
│   ├── CommercialBank.ts     # Commercial bank model
│   ├── Government.ts         # Government model
│   ├── Product.ts            # Product/good model
│   ├── Market.ts             # Market & transaction model
│   ├── Person.ts             # Individual person agent
│   └── Firm.ts               # Business firm agent
├── simulation/
│   └── Economy.ts            # Main simulation coordinator
└── tests/
    ├── CentralBank.test.ts
    ├── CommercialBank.test.ts
    ├── Government.test.ts
    └── Economy.test.ts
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
- **Government Deficit** – period spending minus tax revenue
- **Bank Deposits / Loans** – aggregate commercial bank balance sheet items

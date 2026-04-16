import { EconomyConfig } from './Economy';

export interface ScenarioPreset {
  name: string;
  description: string;
  config: EconomyConfig;
}

export const SCENARIOS: Record<string, ScenarioPreset> = {
  default: {
    name: 'Default',
    description: 'A balanced economy with moderate parameters.',
    config: {},
  },
  recession: {
    name: 'Recession',
    description:
      'Low initial money supply, high taxes, few firms — economy under stress.',
    config: {
      initialMoneySupply: 500_000,
      initialTreasury: 50_000,
      incomeTaxRate: 0.35,
      corporateTaxRate: 0.30,
      numFirms: 2,
      numPeople: 15,
      numBanks: 1,
    },
  },
  boom: {
    name: 'Economic Boom',
    description:
      'High money supply, low taxes, many firms — rapid growth conditions.',
    config: {
      initialMoneySupply: 2_000_000,
      initialTreasury: 200_000,
      incomeTaxRate: 0.10,
      corporateTaxRate: 0.15,
      numFirms: 5,
      numPeople: 20,
      numBanks: 3,
    },
  },
  highInflation: {
    name: 'High Inflation',
    description:
      'Excessive money supply with low interest rates — inflationary pressure.',
    config: {
      initialMoneySupply: 5_000_000,
      initialTreasury: 500_000,
      baseInterestRate: 0.01,
      numFirms: 2,
      numPeople: 15,
      numBanks: 2,
    },
  },
  smallEconomy: {
    name: 'Small Economy',
    description: 'A tiny economy for quick experimentation and testing.',
    config: {
      numPeople: 3,
      numFirms: 1,
      numBanks: 1,
      initialMoneySupply: 100_000,
      initialTreasury: 10_000,
    },
  },
};

export function listScenarios(): Array<{
  key: string;
  name: string;
  description: string;
}> {
  return Object.entries(SCENARIOS).map(([key, preset]) => ({
    key,
    name: preset.name,
    description: preset.description,
  }));
}

export function getScenarioConfig(
  scenarioKey: string,
  overrides: Partial<EconomyConfig> = {}
): EconomyConfig {
  const preset = SCENARIOS[scenarioKey];
  if (!preset) {
    throw new Error(
      `Unknown scenario "${scenarioKey}". Available: ${Object.keys(SCENARIOS).join(', ')}`
    );
  }
  return { ...preset.config, ...overrides };
}

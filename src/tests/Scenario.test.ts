import { Economy } from '../simulation/Economy';
import { listScenarios, getScenarioConfig, SCENARIOS } from '../simulation/Scenario';

describe('Scenarios', () => {
  test('listScenarios returns all presets with key, name, description', () => {
    const list = listScenarios();
    expect(list.length).toBe(Object.keys(SCENARIOS).length);
    for (const s of list) {
      expect(typeof s.key).toBe('string');
      expect(typeof s.name).toBe('string');
      expect(typeof s.description).toBe('string');
    }
  });

  test('getScenarioConfig returns valid config for known scenarios', () => {
    for (const key of Object.keys(SCENARIOS)) {
      const config = getScenarioConfig(key);
      expect(config).toBeDefined();
    }
  });

  test('getScenarioConfig throws for unknown scenario', () => {
    expect(() => getScenarioConfig('nonexistent')).toThrow('Unknown scenario');
  });

  test('getScenarioConfig merges overrides', () => {
    const config = getScenarioConfig('default', { numPeople: 99 });
    expect(config.numPeople).toBe(99);
  });

  test('each scenario produces a runnable economy', () => {
    for (const key of Object.keys(SCENARIOS)) {
      const config = getScenarioConfig(key);
      const eco = new Economy(config);
      const before = eco.ledger.totalBalance();
      for (let i = 0; i < 5; i++) eco.step();
      expect(eco.getPeriod()).toBe(5);
      // Conservation holds for every scenario.
      expect(eco.ledger.totalBalance()).toBeCloseTo(before, 4);
    }
  });

  test('recession scenario has fewer firms than boom', () => {
    const recession = new Economy(getScenarioConfig('recession'));
    const boom = new Economy(getScenarioConfig('boom'));
    expect(recession.firms.length).toBeLessThan(boom.firms.length);
  });
});

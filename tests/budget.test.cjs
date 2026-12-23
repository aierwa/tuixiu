const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

// 固定本地月份，直接测试预算工具和加载已有预算的 reducer。
function load(file, imports, extra = '') {
  const source = fs.readFileSync(path.join(__dirname, '../src', file), 'utf8');
  const compiled = ts.transpileModule(source + extra, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.React }
  }).outputText;
  const exports = {};
  vm.runInNewContext(compiled, { exports, require: name => imports[name] });
  return exports;
}

const dates = { getCurrentMonth: () => '2027-01' };
const utils = load('utils/budgetUtils.ts', { './dateUtils': dates });
const { budgetReducer } = load('contexts/BudgetContext.tsx', {
  react: { createContext: () => ({}) },
  '../utils/dateUtils': dates,
  '../utils/budgetUtils': utils
}, '\nexport { budgetReducer };');

for (const amount of [300, -300]) {
  test(`1 月清零上年结余和历史结余（12 月剩余 ${amount}）`, () => {
    const january = utils.updateBudgetForNewMonth({ remaining: amount, historicalBalance: amount * 2 }, 7000);
    assert.deepEqual({ ...january }, {
      currentMonth: '2027-01', monthlyAmount: 7000, remaining: 7000,
      spent: 0, lastMonthBalance: 0, historicalBalance: 0
    });
    const february = utils.updateBudgetForNewMonth({ ...january, remaining: amount }, 7000, '2027-02');
    assert.equal(february.lastMonthBalance, amount);
    assert.equal(february.historicalBalance, amount);
    assert.equal(february.remaining, 7000 + Math.min(0, amount));
  });
}

test('加载已有 1 月预算时保留支出，解除上年超支扣减', () => {
  const payload = {
    currentMonth: '2028-01', monthlyAmount: 7000, spent: 500,
    lastMonthBalance: -100, historicalBalance: -300, remaining: 6200
  };
  const { budget } = budgetReducer({ budget: {} }, { type: 'SET_BUDGET', payload });
  assert.deepEqual({ ...budget }, { ...payload, lastMonthBalance: 0, historicalBalance: 0, remaining: 6500 });
});

test('12 月仍累计 11 月的历史结余和剩余预算', () => {
  const december = utils.updateBudgetForNewMonth({ remaining: 150, historicalBalance: 500 }, 7000, '2026-12');
  assert.equal(december.lastMonthBalance, 150);
  assert.equal(december.historicalBalance, 650);
});

import { Budget, Expense } from '../types';
import { getCurrentMonth, isDateInCurrentMonth } from './dateUtils';

// 计算当月计入预算的支出总额（预算外不计入）
export const calculateMonthlySpent = (expenses: Expense[]): number => {
  return expenses
    .filter(expense => isDateInCurrentMonth(expense.date))
    .filter(expense => !expense.outside_budget)
    .reduce((total, expense) => total + expense.amount, 0);
};

// 计算有效总预算：正历史结余不增加预算，负历史结余从基础预算中扣减
export const calculateEffectiveBudget = (budget: Pick<Budget, 'monthlyAmount' | 'historicalBalance'>): number => {
  return budget.monthlyAmount + Math.min(0, budget.historicalBalance);
};

// 每年 1 月只沿用基础预算，上一年的盈余和超支都不结转。
export const getMonthlyBalances = (month: string, lastMonthBalance: number, historicalBalance: number) => {
  return month.endsWith('-01')
    ? { lastMonthBalance: 0, historicalBalance: 0 }
    : { lastMonthBalance, historicalBalance };
};

// 计算剩余预算
export const calculateRemainingBudget = (budget: Budget, spent: number): number => {
  return calculateEffectiveBudget(budget) - spent;
};

// 计算日均剩余预算
export const calculateDailyRemaining = (remaining: number, daysRemaining: number): number => {
  if (daysRemaining <= 0) return 0;
  return remaining / daysRemaining;
};

// 检查是否需要更新预算（跨月）
export const shouldUpdateBudget = (currentMonth: string): boolean => {
  return currentMonth !== getCurrentMonth();
};

// 更新预算状态（跨月时）
export const updateBudgetForNewMonth = (
  oldBudget: Pick<Budget, 'remaining' | 'historicalBalance'>,
  monthlyAmount: number,
  currentMonth = getCurrentMonth()
): Budget => {
  const balances = getMonthlyBalances(currentMonth, oldBudget.remaining, oldBudget.historicalBalance + oldBudget.remaining);
  return {
    monthlyAmount,
    currentMonth,
    remaining: calculateEffectiveBudget({ monthlyAmount, historicalBalance: balances.historicalBalance }),
    spent: 0,
    ...balances
  };
};

// 生成默认标签
export const generateDefaultTags = () => {
  return [
    { id: '1', name: '餐饮', color: '#FF6B6B' },
    { id: '2', name: '交通', color: '#4ECDC4' },
    { id: '3', name: '购物', color: '#45B7D1' },
    { id: '4', name: '娱乐', color: '#96CEB4' },
    { id: '5', name: '医疗', color: '#FFEAA7' },
    { id: '6', name: '其他', color: '#DDA0DD' }
  ];
};

// 生成初始预算
export const generateInitialBudget = (defaultMonthlyBudget: number = 8000): Budget => {
  return {
    monthlyAmount: defaultMonthlyBudget,
    currentMonth: getCurrentMonth(),
    remaining: defaultMonthlyBudget,
    spent: 0,
    lastMonthBalance: 0,
    historicalBalance: 0
  };
};

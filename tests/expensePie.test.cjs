const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

const source = fs.readFileSync(path.join(__dirname, '../src/utils/expensePie.ts'), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } });
const utils = {};
vm.runInNewContext(compiled.outputText, { exports: utils });

test('扇区按金额分配角度，整圈连续且保留不足 1% 的分类', () => {
  const amounts = [3927, 1457, 1043, 1000, 1000, 783.6, 584, 89];
  const { slices, walls } = utils.layoutExpensePie(amounts);
  const total = amounts.reduce((a, b) => a + b, 0);
  assert.equal(slices.length, amounts.length);
  slices.forEach(({ start, end, face }, i) => {
    assert.equal(start, i ? slices[i - 1].end : 0);
    assert.ok(Math.abs((end - start) / (2 * Math.PI) - amounts[i] / total) < 1e-10);
    assert.doesNotMatch(face, /NaN|Infinity/);
  });
  for (const wall of walls) assert.doesNotMatch(wall.path, /NaN|Infinity/);
  assert.equal(slices.at(-1).end, Math.PI * 2);
});

test('等高扇区的前方外壁盖住相邻切面，左右两侧均按远近绘制', () => {
  const { walls } = utils.layoutExpensePie([24, 16, 13, 11, 10, 9, 7, 6, 4]);
  const position = (i, kind) => walls.findIndex(w => w.index === i && w.kind === kind);
  // 左侧的第 5 块在第 6 块前面，右侧的第 2 块在第 1 块前面。
  for (const [front, back] of [[4, 5], [1, 0]]) {
    const cut = position(back, 'cut');
    assert.ok(cut >= 0 && position(front, 'outer') > cut);
  }
  const depths = walls.map(w => w.path.match(/v([\d.]+)/)[1]);
  assert.equal(new Set(depths).size, 1);
});

test('单个分类画完整圆环，空区间不画扇区', () => {
  const [whole] = utils.layoutExpensePie([100]).slices;
  assert.equal((whole.face.match(/A/g) || []).length, 4);
  assert.equal(utils.layoutExpensePie([]).slices.length, 0);
  assert.equal(utils.layoutExpensePie([0]).slices.length, 0);
});

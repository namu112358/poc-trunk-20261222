import { expect, test } from 'vitest';

// 検証用に意図的に不安定にしたテスト。FLAKE_RATE (0〜1) の確率で失敗する。
// 既定値は 0 なので、リポジトリ変数 FLAKE_RATE を設定するまでは必ず成功する。
const flakeRate = Number(process.env.FLAKE_RATE || 0);

test('外部 API 呼び出しを模した不安定なテスト', () => {
  expect(Math.random()).toBeGreaterThanOrEqual(flakeRate);
});

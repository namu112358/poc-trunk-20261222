import { expect, test } from 'vitest';

// 検証用: このPR自身のキュー用テストでだけ失敗し、一時的な CI 障害を再現する
const [, pr] = (process.env.GITHUB_HEAD_REF ?? '').match(/^trunk-merge\/pr-(\d+)\//) ?? [];
const failing = pr === '__PR__' && process.env.GITHUB_RUN_ATTEMPT === '1';

test('simulatedInfraError', () => {
  expect(failing).toBe(false);
});

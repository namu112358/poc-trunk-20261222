import { expect, test } from 'vitest';

// 検証用: このPR自身のキュー用テストでだけ失敗し、一時的な CI 障害を再現する
const [, pr] = (process.env.GITHUB_HEAD_REF ?? '').match(/^trunk-merge\/pr-(\d+)\//) ?? [];
const failing = pr === '36';

test('simulatedFlake', () => {
  expect(failing).toBe(false);
});

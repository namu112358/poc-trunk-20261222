import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { parse } from 'yaml';
import { toAttributes } from './attributes.mjs';
import { evaluate, unmet } from './conditions.mjs';
import { decideGate, decideQueueAction, validatePolicy } from './decide.mjs';

const policy = validatePolicy(parse(readFileSync('.github/merge-gate.yml', 'utf8')));
const REPO = 'namu112358/poc-trunk-20261222';
const run = (id, slug, name, conclusion = 'success') => ({ id, app: { slug }, name, conclusion });
const review = (login, state, author_association = 'OWNER') => ({ user: { login }, state, author_association });

/** 門を通る普通の PR。違うところだけを渡す */
function input({ pr = {}, ...rest } = {}) {
  return {
    pr: {
      base: { ref: 'main' },
      head: { ref: 'feature', repo: { full_name: REPO } },
      user: { login: 'namu112358' },
      title: 'feat: x',
      draft: false,
      labels: [],
      assignees: [],
      ...pr,
    },
    files: [{ filename: 'packages/shared/sum.js' }],
    reviews: [],
    checkRuns: [run(1, 'github-actions', 'CI Pass')],
    statuses: [],
    behindBy: 0,
    ...rest,
  };
}
const gate = (overrides) => decideGate(policy, toAttributes(input(overrides)));
const is = (condition, overrides) => evaluate(condition, toAttributes(input(overrides))).ok;

describe('条件式', () => {
  test('引用符・空白・否定・正規表現・数を読む', () => {
    expect(is('base = main')).toBe(true);
    expect(is('-head~=^release-please--')).toBe(true);
    expect(is('#assignee>=1')).toBe(false);
    expect(is('title ~= ^(feat|fix)(\\([a-z]+\\))?!?: \\S')).toBe(true);
    expect(is('check-success=CI Pass')).toBe(true);
  });

  test('知らない属性や壊れた式は、満たした扱いにせず例外にする', () => {
    expect(() => is('queue-position=-1')).toThrow('未対応');
    expect(() => is('-queue-position=-1')).toThrow('未対応');
    expect(() => is('#files>=many')).toThrow('数ではありません');
    expect(() => is({ or: [] })).toThrow('読めません');
    expect(() => is({ xor: ['base=main'] })).toThrow('読めません');
  });

  test('満たしていない条件だけを挙げる', () => {
    const result = evaluate({ and: ['base=main', 'label=a', { or: ['label=b', 'label=c'] }] }, toAttributes(input()));
    expect(unmet(result)).toEqual(['label=a', 'or(label=b, label=c)']);
  });
});

describe('チェックとレビューの読み方', () => {
  test('別の App が付けた同じ名前のチェックを数えない', () => {
    const checkRuns = [run(1, 'evil', 'CI Pass')];
    expect(is('check-success=@github-actions/CI Pass', { checkRuns })).toBe(false);
  });

  test('App を書かない名前は、別の App の成功で失敗を隠せない', () => {
    const checkRuns = [run(1, 'github-actions', 'CI Pass', 'failure'), run(2, 'evil', 'CI Pass')];
    expect(is('check-success=CI Pass', { checkRuns })).toBe(false);
  });

  test('最新の結果を使い、実行中・skipped・neutral は成功にしない', () => {
    for (const conclusion of [null, 'skipped', 'neutral', 'failure']) {
      const checkRuns = [run(2, 'github-actions', 'CI Pass', conclusion), run(1, 'github-actions', 'CI Pass')];
      expect(is('check-success=@github-actions/CI Pass', { checkRuns })).toBe(false);
    }
  });

  test('commit status も読む', () => {
    const statuses = [{ context: 'prereview', state: 'success' }];
    expect(is('check-success=prereview', { statuses })).toBe(true);
  });

  test('書き込み権限の無い人の Approve を数えず、取り下げた Approve も数えない', () => {
    expect(is('#approved-reviews-by>=1', { reviews: [review('x', 'APPROVED', 'NONE')] })).toBe(false);
    const reviews = [review('a', 'APPROVED'), review('a', 'COMMENTED'), review('b', 'APPROVED'), review('b', 'DISMISSED')];
    expect(is('approved-reviews-by=a', { reviews })).toBe(true);
    expect(is('approved-reviews-by=b', { reviews })).toBe(false);
  });

  test('チームの Approve を読む', () => {
    const teams = { '@org/ops': ['a'] };
    expect(is('approved-reviews-by=@org/ops', { teams, reviews: [review('a', 'APPROVED', 'MEMBER')] })).toBe(true);
    expect(is('approved-reviews-by=@org/ops', { teams, reviews: [review('b', 'APPROVED', 'MEMBER')] })).toBe(false);
  });

  test('番人のファイルを改名で外へ出しても見つける', () => {
    const files = [{ filename: 'x.yml', previous_filename: '.github/merge-gate.yml' }];
    expect(is('files~=^\\.github/', { files })).toBe(true);
  });
});

describe('この PoC の方針', () => {
  test('そろった PR は default に入る', () => expect(gate().queue.name).toBe('default'));

  test.each([
    ['draft', { pr: { draft: true } }],
    ['fork', { pr: { head: { ref: 'feature', repo: { full_name: 'evil/x' } } } }],
    ['消えた fork', { pr: { head: { ref: 'feature', repo: null } } }],
    ['積んだ PR (base が main でない)', { pr: { base: { ref: 'feature-1' } } }],
    ['hold', { pr: { labels: [{ name: 'hold' }] } }],
    ['CI が未完了', { checkRuns: [] }],
    ['変更の要求', { reviews: [review('a', 'CHANGES_REQUESTED')] }],
    ['番人のファイル', { files: [{ filename: '.github/workflows/ci.yml' }] }],
  ])('%s は止まる', (_, overrides) => expect(gate(overrides).ok).toBe(false));

  test('番人のファイルは持ち主の Approve で通る', () => {
    const files = [{ filename: '.github/workflows/ci.yml' }];
    expect(gate({ files, reviews: [review('namu112358', 'APPROVED')] }).ok).toBe(true);
    expect(gate({ files, reviews: [review('other', 'APPROVED', 'COLLABORATOR')] }).ok).toBe(false);
  });

  test('urgent は優先し、まとめない', () => {
    const result = gate({ pr: { labels: [{ name: 'urgent' }] } });
    expect(decideQueueAction(result, undefined, '2026-01-01T00:00:00Z')).toEqual({
      type: 'submit',
      body: { priorityName: 'high', allowBatching: false },
    });
  });

  test('版の PR は Approve で門を通るが、自動では投入しない。遅れたら止まる', () => {
    const release = {
      pr: { head: { ref: 'release-please--main', repo: { full_name: REPO } } },
      reviews: [review('namu112358', 'APPROVED')],
    };
    expect(gate({ ...release, reviews: [] }).ok).toBe(false);
    expect(gate({ ...release, behindBy: 1 }).ok).toBe(false);
    expect(decideQueueAction(gate(release), undefined, '2026-01-01T00:00:00Z').type).toBe('none');
  });
});

describe('列の操作', () => {
  const pushed = '2026-12-22T05:00:00Z';
  const entry = (state, stateChangedAt = '2026-12-22T06:00:00Z') => ({ state, stateChangedAt });

  test('列にいる間に条件が崩れたら外す', () => {
    const bad = gate({ pr: { labels: [{ name: 'hold' }] } });
    expect(decideQueueAction(bad, entry('testing'), pushed).type).toBe('dequeue');
    expect(decideQueueAction(bad, entry('failed'), pushed).type).toBe('none');
  });

  test('列にいるなら二重に投入しない', () => {
    expect(decideQueueAction(gate(), entry('pending'), pushed).type).toBe('none');
  });

  test('外れた PR は、頭の commit が替わったら入れ直す', () => {
    expect(decideQueueAction(gate(), entry('failed'), pushed).type).toBe('none');
    expect(decideQueueAction(gate(), entry('cancelled'), pushed).type).toBe('none');
    expect(decideQueueAction(gate(), entry('failed'), '2026-12-22T07:00:00Z').type).toBe('submit');
  });
});

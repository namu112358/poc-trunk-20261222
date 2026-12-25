# Mergify を Trunk で置き換えられるか

## 結論

置き換えられる見込み。ただし Trunk だけでは足りない。Trunk には Mergify の条件式 (`queue_conditions`) に当たるものが無く、「GitHub がマージできると言うか」だけで PR を列に入れる。
そこで、条件式を評価して必須チェックを付ける小さな門 (**Merge Gate**) を足す。

```
PR ──▶ Merge Gate (.github/merge-gate.yml を main から読む)
        ├─ チェック「Merge Gate」を付ける ──▶ ruleset の必須チェック
        └─ Trunk API で投入・取り消し ──▶ Trunk ──▶ trunk-merge/ の Draft PR で CI Pass だけを確認 ──▶ squash
```

## 対応表

根拠の「実機」はこのリポジトリの Trunk で動かしたもの、「再生」は下の再生テスト、「単体」は `npm run test:gate`、「文書」は Trunk の公式文書だけで確かめたもの。

| Mergify で使っている機能 | Trunk での代わり | 根拠 |
| - | - | - |
| `queue_conditions` (作者・ブランチ・題・ラベル・担当者・変更ファイル・Approve・`and` / `or`) | Merge Gate。条件の文字列はそのまま移せる | 再生・単体 |
| `check-success=@app/name` (付けた App まで縛る) | Merge Gate が App の slug まで見る | 再生・単体 |
| `auto_merge_conditions`、`queue` の動作 | 門を通ったら API で投入 (`auto: true`)。ラベルでの投入は Trunk の標準機能 | 投入の API は実機 (下)、ラベルは実機 (#44) |
| `merge_protections` + 必須チェック 1 つ | ruleset の必須チェックを `Merge Gate` と `CI Pass` にする | 未実施 |
| `queue_conditions` と `merge_conditions` を分ける (two-step) | 門は PR 側の必須チェック、列は `requiredStatuses: ["CI Pass"]`。Direct Merge は `off` のまま | 文書 |
| 列の試しの PR でだけ重い CI を流す | `startsWith(github.head_ref, 'trunk-merge/')` で分ける | 文書 |
| `priority_rules` | 投入時の `priorityName`。Trunk の `urgent` は試験中の PR を中断するので、Mergify の `high` に当たるのは `high` | 実機 (#8、#9、#11) |
| `batch_size`、`batch_max_wait_time` | `batchingMinSize`、`batchingMaxWaitTimeMinutes`。1 件だけまとめないのは `allowBatching: false` | 実機 (#17〜#19)、1 件だけの指定は文書 |
| `max_checks_retries: 1` | `autoRerunRules` (`maxReruns: 1`)。**対象のジョブ名を列挙する** | 実機 (#38) |
| `checks_timeout` | `testingTimeoutMinutes` (分単位) | 文書 |
| 積んだ PR を、下が入るまで止める (`base=main`) | 門の `base=main`。Trunk はスタックをまとめて入れることもできる | 単体、実機 (#41・#42、#46・#47) |
| 外れた理由をコメントの Payload から読む | `GET /v2/pull-requests/{id}/queue-entry-history` の `reason` と落ちたチェック | 実機 (#17: `TEST_RUN_REQUIRED_STATUS_FAILED`、`CI Pass`) |
| 列の凍結 | `POST /v2/merge-queues/{id}/pause`、`/drain` | 文書 |

## 再生テスト

移行元 3 リポジトリの、本物の `.mergify.yml` の `queue_conditions` を書き換えずに Merge Gate の評価器へ渡し、最近マージされた PR を判定させた (2026-12-25、読み取りのみ)。

| 移行元 | Mergify がマージした PR を「通す」と判定 | 備考 |
| - | - | - |
| factory-orchestrator | 29 / 29 | 人が手でマージした 1 件は「止める」と判定 |
| 非公開リポジトリ A | 30 / 30 | チームの一覧を読めず、「組織のメンバーの Approve」で代用した |
| 非公開リポジトリ B | 30 / 30 | 開いている 15 件も、通す・止めるが Mergify と一致 |

マージ済みの PR は今の状態 (ラベル、レビュー) で判定した。`#commits-behind` はマージ後に再現できないので 0 とした。

## 実機での投入と取り消し

[#51](https://github.com/namu112358/poc-trunk-20261222/pull/51) を draft のまま使った (GitHub が draft のマージを断るので、`main` には入らない)。

1. API で `priorityName: high`、`allowBatching: false` を付けて投入 → `notReady`。理由は `draft` と `awaitingCheck` (`CI Pass`)。必須チェックがそろうまで列に入れないことを確かめた
2. 条件を満たしていないので、`cli.mjs --enforce` が取り消し → `cancelled`
3. もう一度動かしても何もしない

門を通った PR の自動投入からマージまでは、まだ通していない。

## Mergify と違うところ

1. **`/trunk merge` を打つ人を絞れない。** `commands_restrictions` に当たるものが無く、書き込み権限のある人は誰でも投入できる。必須チェックの Merge Gate で止めるか、`areCommandsEnabled: false` にして API だけで投入する。「持ち主だけが版を出す」は、版の PR への持ち主の Approve に置き換えた。
2. **Merge Gate のチェックを偽れる余地がある。** `GITHUB_TOKEN` で付けたチェックの App は `github-actions` なので、PR でワークフローを足せる人は同じ名前のチェックを作れる。本番では専用の GitHub App で付け、ruleset の必須チェックをその App に縛る。この PoC はまだ `GITHUB_TOKEN` を使っている。
3. **条件にチームを書くなら、`GITHUB_TOKEN` では足りない。** チームの一覧を読む `members: read` が要る。上の専用 App に持たせればよい。読めないときはエラーになり、門は開かない。
4. **「その場」方式が無い。** PR に main を取り込んでから PR 自身でテストする Mergify の設定 (非公開リポジトリ A) は、Trunk では Draft PR でのテストになる。取り込みの commit が積まれないので、レビューや分類のやり直しは減る。代わりに、`trunk-merge/` の PR でレビュー用の bot が動かないようにする。
5. **`.trunk/trunk.yaml` に必須チェックを書かない。** Trunk はテスト中のブランチのものを読むので、PR が自分の門を変えられる。キューの設定 (API か Terraform) に書けば、そちらが優先される。
6. **判定が遅れる。** Mergify は webhook で常に評価するが、Merge Gate は Actions の起動を待つ。取りこぼしは毎時の見直しで拾う。
7. **門が外した PR は、条件が戻っても自動では入れ直さない。** API での取り消しも理由が `USER_REQUESTED` になり、人の取り消しと見分けられない。人の取り消しを打ち消さないよう、同じ commit は入れ直さない側に倒した。戻すには push するか `/trunk merge` を打つ。

## 本番と同じ形で動かす手順

まだ実施していない。上から順に行う (先に必須チェックにすると、チェックが付かず全 PR が止まる)。

1. この PR を `main` に入れる。`pull_request_target` などは `main` にあるワークフローだけが動く
2. Trunk の API キーを作り、Secret `TRUNK_QUEUE_API_KEY` に入れる。権限は **Merge and cancel PRs**、**Set priority on PRs**、**Skip batching**
3. キューの設定で `requiredStatuses` を `["CI Pass"]` にする
4. ruleset「main - PRs」の必須チェックに `Merge Gate` を足す
5. Variable `MERGE_GATE_ENFORCE` を `true` にする (それまでは判定とチェックだけで、投入も取り消しもしない)

手元で判定だけを見る:

```bash
GITHUB_REPOSITORY=namu112358/poc-trunk-20261222 node scripts/merge-gate/cli.mjs --pr <番号>
```

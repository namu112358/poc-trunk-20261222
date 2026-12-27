# poc-trunk-20261222

[Trunk](https://docs.trunk.io) の Merge Queue / Flaky Tests / Dynamic CI を試すための小さなモノレポです。

| パス | 内容 |
| - | - |
| `packages/backend` | 価格計算と、意図的に不安定なテスト (`flaky.test.js`) |
| `packages/frontend` | カート表示。`shared` に依存 |
| `packages/shared` | 共通処理。変更すると全体に影響する扱い |
| `.github/workflows/ci.yml` | テスト。必須チェックにするのは `CI Pass` のみ |
| `.mergify.yml`、`.github/workflows/merge-protections.yml` | マージの決まり (Mergify の `merge_protections` と同じ書き方) と、それを判定してチェック `Merge Protections` を付けるもの |
| `.github/workflows/impacted-targets.yml` | Parallel モード用の影響範囲アップロード |

Flaky Tests と Dynamic CI は Secret `TRUNK_API_KEY` を登録すると動きます。変数は既定値を上書きしたいときだけ設定します。

## GitHub の設定値

Settings → Secrets and variables → Actions で設定します。

| 種類 | 名前 | 用途 |
| - | - | - |
| Secret | `TRUNK_API_KEY` | Flaky Tests と Dynamic CI。権限は **Upload test results** と **Generate Dynamic CI plans** |
| Variable | `TRUNK_ORG_SLUG` | Flaky Tests (既定 `namu112358`) |
| Variable | `TRUNK_TEST_COLLECTION_ID` | Flaky Tests (既定 `aAESiuP7`) |
| Variable | `TRUNK_PARALLEL` | `false` で impacted targets の送信を止める |
| Variable | `TRUNK_DYNAMIC_CI` | `false` で Dynamic CI を止める |
| Variable | `FLAKE_RATE` | 不安定なテストの失敗率 (`0`〜`1`、既定 `0`) |
| Variable | `CI_SLEEP_SECONDS` | CI を遅くしてキューを観察しやすくする秒数 (既定 `0`) |

## 1. Merge Queue

### セットアップ

1. [app.trunk.io](https://app.trunk.io) で organization を作り、Merge Queue タブから GitHub App をこのリポジトリに入れる
2. **Create Queue** でこのリポジトリと `main` を選ぶ
3. GitHub の Settings → Rules → Rulesets で、`main` だけを対象に 2 つ作る
   - **main - update**: *Restrict updates* を有効にし、bypass に Trunk の App を **Exempt** で追加 (既定の *Always* ではマージに失敗する)
   - **main - PRs**: *Require a pull request before merging* と *Require status checks to pass* (`CI Pass`) を有効にする。Trunk は bypass に**入れない**
4. PR に `/trunk merge` とコメントする (取り消しは `/trunk cancel`)

### シナリオ

| 試すこと | 手順 | 期待する結果 |
| - | - | - |
| 基本動作 | PR を 1 つ作り `/trunk merge` | `trunk-merge/` の Draft PR でテストされ、自動でマージされる |
| 意味的コンフリクトの検出 | PR A: `calcTotal` を `totalWithTax` に改名。PR B: `calcTotal` を使う新規ファイルとテストを追加。両方をキューに入れる | 単体では両方成功するが、後ろの PR は前の PR と合わせたテストで失敗し、`main` は壊れない |
| Batching | Settings → Batching を ON にし、複数の PR を続けて投入 | 1 回の CI でまとめてテストされる。失敗する PR を混ぜると二分探索で特定される |
| Parallel | 対象 PR で targets の送信が成功してから、キューを Parallel に切り替える。backend だけの PR と frontend だけの PR を投入 | 別レーンで並行してテストされる。`shared` を変える PR は両方を待つ |
| Anti-flake | `FLAKE_RATE=0.5`、Optimistic Merge Queue を ON、Pending Failure Depth を 1 以上にし、PR を 3 つ投入 | 前の PR が偶然失敗しても、後ろの PR が成功すればまとめてマージされる |
| 優先度 | `/trunk merge --priority=urgent` | 先に並んだ PR より優先される |

`CI_SLEEP_SECONDS=60` にするとキューの並びを追いやすくなります。

## 2. Flaky Tests

1. Trunk で test collection を作り (作成済み: `aAESiuP7`)、`TRUNK_API_KEY` を登録する
2. `FLAKE_RATE=0.3` にして、PR と `main` の CI を何度か実行する。失敗したジョブを同じコミットで再実行すると pass-on-retry として検出される
3. Trunk で Quarantining を有効にすると、隔離されたテストが失敗しても `CI Pass` は成功する

Anti-flake を試すときは隔離を切っておかないと、失敗自体が起きません。

## 3. Dynamic CI

1. Trunk の Dynamic CI ページから、**Trunk** と **Trunk CI** の両方の GitHub App を入れる
2. `TRUNK_API_KEY` を登録する
3. PR を作り、`Dynamic CI` ジョブのログで判定を見る。最初は Learning モードなので、ジョブは省略されない

実際に省略する Enforced モードは、最初に使ってから 14 日間が無料で、その後は支払い方法の登録が必要です。

## ローカル実行

```bash
npm ci
npm test
```

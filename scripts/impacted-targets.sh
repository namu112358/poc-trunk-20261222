#!/usr/bin/env bash
# 標準入力の変更ファイル一覧から impacted targets を 1 行ずつ出力する。
# 全体に影響する変更なら ALL だけを出力する。
set -euo pipefail

targets=()
while IFS= read -r file; do
  case "$file" in
    packages/backend/*) targets+=(backend) ;;
    packages/frontend/*) targets+=(frontend) ;;
    docs/* | *.md) targets+=(docs) ;;
    # packages/shared、CI 設定、package.json などは全パッケージに影響する
    *) echo ALL; exit 0 ;;
  esac
done

if ((${#targets[@]})); then printf '%s\n' "${targets[@]}" | sort -u; fi

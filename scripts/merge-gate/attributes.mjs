// GitHub API の応答を、条件式が読む属性に変える。

/** 書き込み権限のある人のレビューだけを数える (公開リポジトリでは誰でもレビューできるため) */
const TRUSTED = new Set(["OWNER", "MEMBER", "COLLABORATOR"]);

function latestReviews(reviews) {
  const latest = new Map();
  for (const r of reviews) {
    if (!r.user || !TRUSTED.has(r.author_association)) continue;
    if (!["APPROVED", "CHANGES_REQUESTED", "DISMISSED"].includes(r.state)) continue;
    latest.set(r.user.login, r.state); // API は古い順に返す
  }
  return latest;
}

/**
 * 成功したチェックの名前。`@<App の slug>/<名前>` は付けた App まで縛る。
 * App を書かない名前は、同じ名前のものが全部成功しているときだけ数える (別の App の成功で上書きさせない)。
 */
function successfulChecks(checkRuns, statuses) {
  const latest = new Map();
  for (const run of [...checkRuns].sort((a, b) => a.id - b.id)) {
    latest.set(`@${run.app.slug}/${run.name}`, { name: run.name, ok: run.conclusion === "success" });
  }
  const results = [...latest.values(), ...statuses.map((s) => ({ name: s.context, ok: s.state === "success" }))];
  const qualified = [...latest].filter(([, v]) => v.ok).map(([k]) => k);
  const plain = [...new Set(results.map((r) => r.name))].filter((name) =>
    results.every((r) => r.name !== name || r.ok),
  );
  return [...qualified, ...plain];
}

/** @param teams `{ "@org/team": ["login", ...] }`。条件に書かれたチームだけを渡す */
export function toAttributes({ pr, files, reviews, checkRuns, statuses, behindBy, teams = {} }) {
  const byState = (state) => {
    const logins = [...latestReviews(reviews)].filter(([, s]) => s === state).map(([login]) => login);
    const teamNames = Object.entries(teams)
      .filter(([, members]) => members.some((m) => logins.includes(m)))
      .map(([name]) => name);
    return { logins, withTeams: [...logins, ...teamNames] };
  };
  return {
    base: pr.base.ref,
    head: pr.head.ref,
    "head-repo-full-name": pr.head.repo?.full_name ?? "",
    author: pr.user.login,
    title: pr.title,
    draft: pr.draft,
    label: pr.labels.map((l) => l.name),
    assignee: pr.assignees.map((a) => a.login),
    // 改名は、元のパスも変えたものとして数える (番人のファイルを改名で外へ逃がさない)
    files: files.flatMap((f) => (f.previous_filename ? [f.filename, f.previous_filename] : [f.filename])),
    "approved-reviews-by": byState("APPROVED").withTeams,
    "changes-requested-reviews-by": byState("CHANGES_REQUESTED").withTeams,
    "check-success": successfulChecks(checkRuns, statuses),
    "commits-behind": behindBy,
  };
}

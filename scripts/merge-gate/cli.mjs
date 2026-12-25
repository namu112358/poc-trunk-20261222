// 使い方: node scripts/merge-gate/cli.mjs (--pr <番号> | --sha <commit> | --all) [--publish] [--enforce]
//   --publish  チェック「Merge Gate」を付ける (GitHub App か GITHUB_TOKEN が要る)
//   --enforce  Trunk の列に入れる・外す。付けなければ、すること (action) を表示するだけ
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { parse } from "yaml";
import { toAttributes } from "./attributes.mjs";
import { decideGate, decideQueueAction, validatePolicy } from "./decide.mjs";

const CHECK_NAME = "Merge Gate";
const { values: args } = parseArgs({
  options: {
    pr: { type: "string" },
    sha: { type: "string" },
    all: { type: "boolean" },
    publish: { type: "boolean" },
    enforce: { type: "boolean" },
  },
});
const repo = process.env.GITHUB_REPOSITORY;
if (!repo) throw new Error("GITHUB_REPOSITORY が要ります");
const policyText = readFileSync(new URL("../../.github/merge-gate.yml", import.meta.url), "utf8");
const policy = validatePolicy(parse(policyText));

function gh(path, body) {
  const extra = body ? ["--method", "POST", "--input", "-"] : [];
  const out = execFileSync("gh", ["api", path, ...extra], {
    input: body && JSON.stringify(body),
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
  return JSON.parse(out);
}

function ghAll(path, pick = (page) => page) {
  const items = [];
  for (let page = 1; ; page++) {
    const batch = pick(gh(`${path}${path.includes("?") ? "&" : "?"}per_page=100&page=${page}`));
    items.push(...batch);
    if (batch.length < 100) return items;
  }
}

async function trunk(path, { method = "GET", body } = {}) {
  const res = await fetch(`https://api.trunk.io/v2${path}`, {
    method,
    headers: { Authorization: `Bearer ${process.env.TRUNK_API_KEY}`, "Content-Type": "application/json" },
    body: body && JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`Trunk ${method} ${path}: ${res.status} ${text.slice(0, 300)}`);
  return JSON.parse(text);
}

async function findQueue(targetBranch) {
  const { data } = await trunk("/merge-queues?limit=100");
  const url = `https://github.com/${repo}`.toLowerCase();
  const queue = data.find((q) => q.repositoryUrl.toLowerCase() === url && q.targetBranch === targetBranch);
  if (!queue) throw new Error(`${repo} の ${targetBranch} のキューがありません`);
  return queue;
}

function targets() {
  if (args.pr) return [Number(args.pr)];
  const open = ghAll(`repos/${repo}/pulls?state=open`);
  return open.filter((pr) => args.all || pr.head.sha === args.sha).map((pr) => pr.number);
}

function readAttributes(pr) {
  const sha = pr.head.sha;
  const teams = {};
  for (const [, org, team] of policyText.matchAll(/reviews-by\s*=\s*@([\w-]+)\/([\w-]+)/g)) {
    teams[`@${org}/${team}`] ??= ghAll(`orgs/${org}/teams/${team}/members`).map((m) => m.login);
  }
  return toAttributes({
    pr,
    teams,
    files: ghAll(`repos/${repo}/pulls/${pr.number}/files`),
    reviews: ghAll(`repos/${repo}/pulls/${pr.number}/reviews`),
    checkRuns: ghAll(`repos/${repo}/commits/${sha}/check-runs`, (p) => p.check_runs),
    statuses: ghAll(`repos/${repo}/commits/${sha}/status`, (p) => p.statuses),
    behindBy: gh(`repos/${repo}/compare/${encodeURIComponent(pr.base.ref)}...${sha}`).behind_by,
  });
}

async function run(number) {
  const pr = gh(`repos/${repo}/pulls/${number}`);
  // Trunk のテスト用 PR には何も付けない。人がこの名前のブランチで PR を作っても、必須チェックが付かずに止まる
  if (pr.state !== "open" || pr.head.ref.startsWith("trunk-merge/")) return;

  const gate = decideGate(policy, readAttributes(pr));
  const title = gate.ok ? `列 ${gate.queue.name} の条件を満たした` : "条件待ち";
  const summary = gate.ok
    ? title
    : gate.waiting.map((w) => `### ${w.queue}\n${w.unmet.map((u) => `- \`${u}\``).join("\n")}`).join("\n\n");

  if (args.publish) {
    gh(`repos/${repo}/check-runs`, {
      name: CHECK_NAME,
      head_sha: pr.head.sha,
      ...(gate.ok ? { status: "completed", conclusion: "success" } : { status: "in_progress" }),
      output: { title, summary },
    });
  }

  let action = { type: "none", reason: "TRUNK_API_KEY が無い" };
  if (process.env.TRUNK_API_KEY) {
    const queue = await findQueue(policy.target_branch ?? "main");
    const found = await trunk(`/pull-requests?repositoryId=${queue.repositoryId}&number=${number}`);
    const tracked = found.data[0];
    const suites = ghAll(`repos/${repo}/commits/${pr.head.sha}/check-suites`, (p) => p.check_suites);
    const pushedAt = suites.map((s) => s.created_at).sort()[0] ?? pr.updated_at;
    action = decideQueueAction(gate, tracked?.queueEntry, pushedAt);
    if (args.enforce && action.type === "submit") {
      await trunk(`/merge-queues/${queue.id}/pull-requests`, { method: "POST", body: { number, ...action.body } });
    } else if (args.enforce && action.type === "dequeue") {
      await trunk(`/pull-requests/${tracked.id}/dequeue`, { method: "POST" });
    }
  }
  console.log(JSON.stringify({ pr: number, ok: gate.ok, queue: gate.queue?.name, waiting: gate.waiting, action }, null, 2));
}

let failed = false;
for (const number of targets()) {
  try {
    await run(number);
  } catch (error) {
    failed = true;
    console.error(`#${number}: ${error.message}`);
  }
}
if (failed) process.exitCode = 1;

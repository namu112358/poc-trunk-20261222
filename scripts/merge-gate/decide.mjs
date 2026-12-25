import { evaluate, unmet } from "./conditions.mjs";

const QUEUE_KEYS = new Set(["name", "auto", "priority", "batch", "conditions"]);

export function validatePolicy(policy) {
  if (!Array.isArray(policy?.queues) || policy.queues.length === 0) throw new Error("queues がありません");
  for (const queue of policy.queues) {
    for (const key of Object.keys(queue)) {
      if (!QUEUE_KEYS.has(key)) throw new Error(`${queue.name}: 知らない設定です: ${key}`);
    }
    if (!queue.name || !Array.isArray(queue.conditions) || queue.conditions.length === 0) {
      throw new Error("各 queue に name と conditions が要ります");
    }
  }
  return policy;
}

/** 上から順に見て、条件をすべて満たす最初の列を選ぶ (Mergify の queue_rules と同じ) */
export function decideGate(policy, attributes) {
  const waiting = [];
  for (const queue of policy.queues) {
    const result = evaluate({ and: queue.conditions }, attributes);
    if (result.ok) return { ok: true, queue, waiting: [] };
    waiting.push({ queue: queue.name, unmet: unmet(result) });
  }
  return { ok: false, queue: null, waiting };
}

const ENDED = new Set(["merged", "failed", "cancelled"]);

/**
 * 列に入れるか、外すか。
 * 一度外れた PR は、頭の commit が替わるまで入れ直さない (Mergify と同じ。落ちるテストの繰り返しと、人の取り消しの打ち消しを防ぐ)。
 * @param entry Trunk の queueEntry。無ければ undefined
 * @param headPushedAt 頭の commit が push された時刻
 */
export function decideQueueAction(gate, entry, headPushedAt) {
  const active = entry !== undefined && !ENDED.has(entry.state);
  if (!gate.ok) return active ? { type: "dequeue" } : { type: "none", reason: "条件待ち" };
  if (active) return { type: "none", reason: "列にいる" };
  if (!gate.queue.auto) return { type: "none", reason: "人が投入する列" };
  if (entry && Date.parse(entry.stateChangedAt) >= Date.parse(headPushedAt)) {
    return { type: "none", reason: `この commit は一度外れている (${entry.state})` };
  }
  const body = {};
  if (gate.queue.priority) body.priorityName = gate.queue.priority;
  if (gate.queue.batch === false) body.allowBatching = false;
  return { type: "submit", body };
}

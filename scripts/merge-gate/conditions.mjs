// Mergify の条件式 (https://docs.mergify.com/configuration/conditions/) のうち、移行元で使っているものを評価する。
// 知らない属性・書き方は例外にする。黙って満たした扱いにすると、門が開いてしまう。

const NAME = "[a-z][a-z-]*";
const PATTERN = new RegExp(`^(-)?(#)?(${NAME})\\s*(?:(~=|!=|>=|<=|=|>|<)\\s*(.*))?$`, "s");

const NUMERIC = {
  "=": (a, b) => a === b,
  "!=": (a, b) => a !== b,
  ">=": (a, b) => a >= b,
  "<=": (a, b) => a <= b,
  ">": (a, b) => a > b,
  "<": (a, b) => a < b,
};

function lookup(attributes, name, text) {
  if (!Object.hasOwn(attributes, name)) throw new Error(`未対応の属性です: ${text}`);
  return attributes[name];
}

function evaluateText(text, attributes) {
  const match = PATTERN.exec(text.trim());
  if (!match) throw new Error(`条件を読めません: ${text}`);
  const [, negated, count, name, operator, raw] = match;
  const value = lookup(attributes, name, text);
  const expected = raw?.trim().replace(/^(["'])(.*)\1$/s, "$2");

  let ok;
  if (count) {
    if (!NUMERIC[operator]) throw new Error(`# には数の比較が要ります: ${text}`);
    if (!/^\d+$/.test(expected)) throw new Error(`数ではありません: ${text}`);
    ok = NUMERIC[operator](Array.isArray(value) ? value.length : Number(value), Number(expected));
  } else if (operator === undefined) {
    if (typeof value !== "boolean") throw new Error(`真偽値の属性ではありません: ${text}`);
    ok = value;
  } else {
    const values = (Array.isArray(value) ? value : [value]).map(String);
    if (operator === "=") ok = values.includes(expected);
    else if (operator === "!=") ok = !values.includes(expected);
    else if (operator === "~=") {
      const regex = new RegExp(expected);
      ok = values.some((v) => regex.test(v));
    } else throw new Error(`この比較は # を付けた数にだけ使えます: ${text}`);
  }
  return negated ? !ok : ok;
}

/**
 * @param {string | object} condition 文字列、または { and | or | not: [...] }
 * @returns {{ ok: boolean, label: string, children?: object[] }}
 */
export function evaluate(condition, attributes) {
  if (typeof condition === "string") {
    return { ok: evaluateText(condition, attributes), label: condition };
  }
  const entries = Object.entries(condition ?? {});
  if (entries.length !== 1) throw new Error(`条件を読めません: ${JSON.stringify(condition)}`);
  const [kind, list] = entries[0];
  if (!["and", "or", "not"].includes(kind) || !Array.isArray(list) || list.length === 0) {
    throw new Error(`条件を読めません: ${JSON.stringify(condition)}`);
  }
  const children = list.map((c) => evaluate(c, attributes));
  const all = children.every((c) => c.ok);
  const ok = kind === "or" ? children.some((c) => c.ok) : kind === "not" ? !all : all;
  return { ok, label: kind, children };
}

/** 満たしていない条件を、人が読める行にする */
export function unmet(result) {
  if (result.ok) return [];
  if (result.label === "and") return result.children.flatMap(unmet);
  if (result.children) {
    const format = (r) => (r.children ? `${r.label}(${r.children.map(format).join(", ")})` : r.label);
    return [format(result)];
  }
  return [result.label];
}

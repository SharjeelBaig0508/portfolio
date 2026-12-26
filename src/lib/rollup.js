// Shared by the Cloudflare Pages Function (production) and the Astro dev server.
export const MAX_ROWS = 100;
const MAX_BYTES = 20_000;
const MAX_VALUE = 1e12;

export class RollupError extends Error {
  constructor(code, message, rows = []) {
    super(message);
    this.code = code;
    this.rows = rows;
  }
}

/** Turn flat {label, parent, value} rows into a tree with rolled-up totals. */
export function rollup(rows) {
  if (!Array.isArray(rows) || rows.length === 0) {
    throw new RollupError('invalid_rows', 'Send a non-empty "rows" array.');
  }
  if (rows.length > MAX_ROWS) {
    throw new RollupError('too_many_rows', `Send at most ${MAX_ROWS} rows.`);
  }

  const nodes = new Map();
  for (const [i, row] of rows.entries()) {
    const label = typeof row?.label === 'string' ? row.label.trim() : '';
    if (!label || label.length > 60) {
      throw new RollupError('invalid_label', `Row ${i + 1} needs a label of 1 to 60 characters.`);
    }
    if (nodes.has(label)) {
      throw new RollupError('duplicate_label', `"${label}" appears more than once.`, [label]);
    }
    const value = row.value ?? 0;
    if (typeof value !== 'number' || !Number.isFinite(value) || Math.abs(value) > MAX_VALUE) {
      throw new RollupError('invalid_value', `"${label}" needs a number between -1e12 and 1e12.`, [label]);
    }
    if (row.parent != null && typeof row.parent !== 'string') {
      throw new RollupError('invalid_parent', `The parent of "${label}" must be a label or null.`, [label]);
    }
    nodes.set(label, { label, parent: row.parent?.trim() || null, value, total: 0, children: [] });
  }

  const roots = [];
  for (const node of nodes.values()) {
    if (node.parent === null) {
      roots.push(node);
      continue;
    }
    const parent = nodes.get(node.parent);
    if (!parent) {
      throw new RollupError('unknown_parent', `"${node.label}" points to "${node.parent}", which does not exist.`, [node.label]);
    }
    parent.children.push(node);
  }

  // Anything not reachable from a root is part of, or hangs off, a cycle.
  const seen = new Set();
  const sum = (node) => {
    seen.add(node.label);
    node.total = node.children.reduce((t, child) => t + sum(child), node.value);
    return node.total;
  };
  const total = roots.reduce((t, root) => t + sum(root), 0);
  if (seen.size !== nodes.size) {
    const stuck = [...nodes.keys()].filter((label) => !seen.has(label));
    throw new RollupError('cycle', `These rows never reach a top level: ${stuck.join(', ')}.`, stuck);
  }

  const clean = ({ label, value, total, children }) => ({ label, value, total, children: children.map(clean) });
  return { total, tree: roots.map(clean) };
}

const json = (status, body, headers = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers },
  });
const fail = (status, code, message, extra, headers) => json(status, { error: { code, message, ...extra } }, headers);

export async function handleRollup(request) {
  if (request.method !== 'POST') {
    return fail(405, 'method_not_allowed', 'Use POST.', {}, { allow: 'POST' });
  }
  const text = await request.text();
  if (text.length > MAX_BYTES) return fail(413, 'too_large', 'Keep the body under 20 KB.');
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    return fail(400, 'invalid_json', 'The body is not valid JSON.');
  }
  try {
    return json(200, rollup(body?.rows));
  } catch (error) {
    if (error instanceof RollupError) return fail(422, error.code, error.message, { rows: error.rows });
    throw error;
  }
}

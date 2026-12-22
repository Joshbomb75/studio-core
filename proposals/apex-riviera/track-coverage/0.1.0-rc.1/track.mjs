// Track coverage 0.1.0-rc.1 | evidence 0.1.1, structural subset only.
// Requires trusted local projection and standard, unmodified JavaScript intrinsics.
// No game state, external I/O, callback, object input, or acceptance decision.
const index = x => Number.isInteger(x) && x >= 1 && x <= 64
const list = x => Array.isArray(x) && x.length <= 64 && x.every(index)
const reason = s => typeof s === 'string' && /^[a-z](?:[a-z0-9-]{0,46}[a-z0-9])?$/.test(s)
const pair = a => Array.isArray(a) && reason(a[0]) && index(a[1])
const key = a => a[0] + ':' + a[1]

// Compact positional arrays only. Cap work before decoding. Reject aliases.
function decode(text, width) {
  if (typeof text !== 'string' || text.length > 2048 || /[^a-z0-9"\[\],-]/.test(text)) return
  let depth = 0
  for (const c of text) {
    if (c === '[' && ++depth > 3) return
    if (c === ']' && --depth < 0) return
  }
  if (depth !== 0) return
  let a
  try { a = JSON.parse(text) } catch { return }
  if (Array.isArray(a) && a.length === width && a[0] === 'track-1' &&
      JSON.stringify(a) === text) return a
}

function prepare(plan) {
  if (!plan || !index(plan[1]) || !Array.isArray(plan[2]) || plan[2].length > 16) return
  const [, n, windows] = plan
  const events = [], selected = new Set()
  for (const w of windows) {
    if (!pair(w) || w.length !== 4) return
    const [, at, lead, tail] = w
    if (at > n || !Number.isInteger(lead) || lead < 0 || lead >= at ||
        !Number.isInteger(tail) || tail < 0 || tail > n - at) return
    if (events.includes(key(w))) return
    events.push(key(w))
    for (let i = at - lead; i <= at + tail; i++) selected.add(i)
  }
  const rows = Array.from({length: n}, (_, i) => i + 1)
  return {rows, events, retained: rows.filter(i => selected.has(i))}
}

function first(a, b) {
  for (let i = 0; i < Math.max(a.length, b.length); i++) if (a[i] !== b[i]) return i + 1
  return null
}

function delta(want, got) {
  return {
    first: first(want, got),
    missing: want.filter(i => !got.includes(i)),
    extra: [...new Set(got.filter(i => !want.includes(i)))],
    repeated: [...new Set(got.filter((i, j) => got.indexOf(i) !== j))]
  }
}

export function compareTrack(expected, observed) {
  const plan = prepare(decode(expected, 3))
  if (!plan) return {status: 'invalid-plan'}
  const r = decode(observed, 4)
  if (arguments.length !== 2 || !r || !list(r[1]) || !Array.isArray(r[2]) ||
      r[2].length > 16 || !r[2].every(e => pair(e) && e.length === 2) || !list(r[3])) {
    return {status: 'invalid-report'}
  }
  const rows = delta(plan.rows, r[1])
  const retained = delta(plan.retained, r[3])
  const firstEvent = first(plan.events, r[2].map(key))
  const unbacked = [...new Set(r[3].filter(i => !r[1].includes(i)))]
  const mismatch = rows.first !== null || retained.first !== null || firstEvent !== null
  return {status: mismatch ? 'mismatch' : 'aligned', rows, firstEvent, retained, unbacked}
}

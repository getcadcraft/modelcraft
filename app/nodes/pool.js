/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: nothing here is shown to a person; what goes wrong is only logged. */
/**
 * pool.js — cc-nodes (MW.886): the workers a long solve sends its slow nodes to. Evaluator.solve({ pool }) asks `takes(job)` and `run(job)`.
 * A job and its answer are plain data (numbers, text, typed arrays, arrays and plain objects; a solid value is such data too); what cannot be
 * copied that way stays on the screen's thread. The solid Booleans and the fillet need the mesh engine: a worker loads it from `engineUrl`
 * (MW.1421; an import map does not reach a worker), and without that address, or when it does not load, they stay on the screen's thread.
 * Workers start when first needed. stop()
 * ends the busy ones for good; the next job starts fresh ones. A worker that cannot start marks the pool `broken` and everything is worked
 * out on the screen's thread as before.
 */
/** The node types that need the mesh engine. */
export const ENGINE_NODES = new Set(['solid_union', 'solid_subtract', 'solid_intersect', 'solid_fillet']);

/** Can a value be copied to a worker and back unchanged? */
export function plain(v, seen = new Set()) {
  if (v === null || typeof v !== 'object') return typeof v !== 'function' && typeof v !== 'symbol';
  if (ArrayBuffer.isView(v) || seen.has(v)) return true;
  seen.add(v);
  if (Array.isArray(v)) return v.every((x) => plain(x, seen));
  const p = Object.getPrototypeOf(v);
  if (p !== null && Object.getPrototypeOf(p) !== null) return false;   // an instance of a class would arrive without its methods
  return Object.values(v).every((x) => plain(x, seen));
}

/** Started from a blob: stub that imports worker.js. A page that is cross-origin isolated (PartCraft: COEP require-corp) refuses a worker
 *  loaded straight from its address unless that file is served with the same header; a blob: worker takes the page's own. */
function start() {
  if (typeof Worker === 'undefined') return null;
  const stub = URL.createObjectURL(new Blob(['import ' + JSON.stringify(new URL('./worker.js', import.meta.url).href) + ';\n'], { type: 'text/javascript' }));
  try { return new Worker(stub, { type: 'module' }); } finally { setTimeout(() => URL.revokeObjectURL(stub), 60000); }
}

export class Pool {
  /** size = cores to use (1 = none). engineUrl = the page's address of the mesh engine. spawn = () → a Worker (tests hand in their own). */
  constructor({ size = 1, engineUrl = null, spawn = start, log = (m) => console.debug(m) } = {}) {
    this.engineUrl = engineUrl; this.noEngine = false;
    this.size = Math.max(1, Math.floor(size) || 1);
    this.spawn = spawn; this.log = log; this.broken = false; this.idle = []; this.busy = new Map(); this.next = 0; this.started = 0; this.stopped = 0;
  }

  takes(job) {
    if (this.broken) return false;
    const nodes = job.nodes || [job.node];
    if (((!this.engineUrl || this.noEngine) && nodes.some((n) => ENGINE_NODES.has(n.type))) || !plain(job.values)) { this.log('nodes: ' + nodes.map((n) => n.id).join(' ') + ' stays on the screen thread'); return false; }
    return true;
  }

  /** → Promise of { result, ms } or { fallback: true } (the caller then works it out itself). Never rejects; never settles after stop(). */
  run(job, onProgress = null) {
    return new Promise((done) => {
      let w = this.idle.pop();
      if (!w) {
        try { w = this.spawn(); } catch (e) { w = null; this.log('nodes: no worker: ' + (e && e.message || e)); }
        if (!w) { this.broken = true; done({ fallback: true }); return; }
        this.started++;
      }
      const id = ++this.next;
      this.busy.set(w, id);
      const settle = (res, keep) => {
        if (this.busy.get(w) !== id) return;
        this.busy.delete(w);
        if (keep && this.idle.length < this.size) this.idle.push(w); else w.terminate();
        done(res);
      };
      w.onmessage = ({ data }) => {
        if (data.id !== id) return;
        if (data.progress) onProgress?.(data.progress);
        else if (data.fallback) { if (data.noEngine) this.noEngine = true; this.log('nodes: worker: ' + data.fallback); settle({ fallback: true }, true); }
        else settle({ result: data.result, ms: data.ms }, true);
      };
      w.onerror = (e) => { e?.preventDefault?.(); this.broken = true; this.log('nodes: worker failed: ' + (e?.message || 'could not start')); settle({ fallback: true }, false); };
      const engine = (job.nodes || [job.node]).some((n) => ENGINE_NODES.has(n.type)) ? this.engineUrl : null;
      try { w.postMessage(engine ? { id, job, engine } : { id, job }); } catch (e) { this.log('nodes: not sent: ' + e.message); settle({ fallback: true }, true); }
    });
  }

  /** End the workers that are working. */
  stop() { for (const w of this.busy.keys()) { w.terminate(); this.stopped++; } this.busy.clear(); }
  dispose() { this.stop(); for (const w of this.idle) w.terminate(); this.idle = []; }
}

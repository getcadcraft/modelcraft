/* SPDX-License-Identifier: Apache-2.0 */
/**
 * size-map-ui.js — the Size tab of Model info (MW.80; the measuring and the boxes are size-map.js). One pane:
 *
 *   breadcrumb, the map (SVG, one box per part, colour per kind, legend), the total, the twenty largest things (sortable),
 *   what is picked with Where used and Purge unused.
 *
 * ctx = {t, model, fileHead, select(defId) → {total, selected}, purge() → n, bytes, el, setLive(on)}.
 * Click a box: it is picked (and, for a group or component, selected in the model: the dialog is not modal while this tab
 * is shown). Double-click or Enter: inside. Backspace or the breadcrumb: up. Arrow keys: the next box that way.
 */
import { sizeTreeAsync, layout, largest } from './size-map.js';

const W = 640, H = 340, SVG = 'http://www.w3.org/2000/svg';
const KINDS = ['image', 'component', 'group', 'mesh', 'geometry', 'material', 'scene', 'anim', 'other'];
const svgEl = (tag, attrs = {}, ...kids) => {
  const e = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  for (const c of kids) if (c != null) e.append(c);
  return e;
};

export function buildSizePane(ctx) {
  const { t, model, el, bytes } = ctx;
  const pct = (x) => (x >= 0.1 ? Math.round(x * 100) : x >= 0.001 ? (x * 100).toFixed(1) : '<0.1') + '%';
  const label = (n) => (n.group ? t('mi.size.other', { n: n.children.length }) : n.key || n.part ? t('mi.size.n.' + (n.key || n.part)) : n.name);
  let tree = null, path = [], picked = null, status = '', sort = { col: 'size', dir: -1 }, ctl = null, busy = false, cur = null;
  const root = el('div', { className: 'mc-sz', dataset: { sizeMap: '' } });
  const live = el('p', { className: 'mc-note' }, t('mi.size.live'));
  const crumbs = el('nav', { className: 'mc-sz-crumbs', 'aria-label': t('mi.size.crumbs'), dataset: { szCrumbs: '' } });
  const mapBox = el('div', { className: 'mc-sz-map' });
  const total = el('p', { className: 'mc-note', dataset: { szTotal: '' } });
  const legend = el('ul', { className: 'mc-sz-legend' }, ...KINDS.map((k) => el('li', {}, el('span', { className: 'mc-sz-sw mc-sz-k-' + k }), t('mi.size.kind.' + k))));
  const side = el('div', { className: 'mc-sz-side' });
  const stat = el('p', { className: 'mc-note', role: 'status', 'aria-live': 'polite', dataset: { szStatus: '' } });
  root.append(live, crumbs, mapBox, total, legend, stat, side, el('p', { className: 'mc-note' }, t('mi.size.hint')), el('p', { className: 'mc-note' }, t('mi.size.shrinknote')));

  const say = (s) => { status = s; stat.textContent = s; };
  /** The chain of nodes from the root to `target` (target excluded); null when it is not in the tree. */
  const chain = (x, target, acc = []) => {
    if (x === target) return acc;
    for (const c of x.children) { const r = chain(c, target, [...acc, x]); if (r) return r; }
    return null;
  };
  const here = () => path[path.length - 1] || tree;

  function renderCrumbs() {
    crumbs.replaceChildren();
    const chainNodes = [tree, ...path.slice(1)];
    chainNodes.forEach((n, i) => {
      if (i) crumbs.append(el('span', { 'aria-hidden': 'true' }, ' › '));
      const last = i === chainNodes.length - 1;
      const b = el('button', { type: 'button', className: 'mc-sz-crumb', dataset: { szCrumb: String(i) }, ...(last ? { 'aria-current': 'location' } : {}) }, label(n));
      b.addEventListener('click', () => { path = path.slice(0, i + 1); cur = null; render(); focusBox(); });
      crumbs.append(b);
    });
  }
  let boxes = [], boxEls = [];
  function renderMap() {
    mapBox.replaceChildren();
    const node = here();
    boxes = layout(node, W, H);
    const svg = svgEl('svg', { viewBox: `0 0 ${W} ${H}`, class: 'mc-sz-svg', role: 'group', 'aria-label': t('mi.size.map'), 'data-sz-svg': '' });
    boxEls = [];
    if (cur === null || cur >= boxes.length) cur = boxes.length ? 0 : null;
    boxes.forEach((b, i) => {
      const n = b.node;
      const placed = n.placed > 0 ? t('mi.size.boxplaced', { n: n.placed }) : '';
      const name = label(n);
      const sizeText = bytes(n.bytes), share = pct(n.bytes / node.bytes);
      const inner = n.children.length ? ' ' + t('mi.size.inside', { name, n: n.children.length }) : '';
      const aria = t('mi.size.box', { name, size: sizeText, share, parent: label(node), placed }) + inner;
      const marked = picked && (picked === n || n.children.includes(picked) && n.group);
      const g = svgEl('g', { class: 'mc-sz-box' + (marked ? ' is-picked' : ''), tabindex: i === cur ? 0 : -1, role: 'button', 'aria-label': aria, 'aria-pressed': marked ? 'true' : 'false',
        'data-sz-box': i, 'data-sz-name': name, 'data-sz-bytes': n.bytes, 'data-sz-kind': n.kind, ...(n.placed ? { 'data-sz-placed': n.placed } : {}) });
      g.append(svgEl('rect', { x: b.x + 0.5, y: b.y + 0.5, width: Math.max(0, b.w - 1), height: Math.max(0, b.h - 1), class: 'mc-sz-k-' + n.kind }));
      const tip = svgEl('title'); tip.textContent = `${name} — ${sizeText} (${share})${placed}`; g.append(tip);
      if (b.w > 64 && b.h > 30) {
        const chars = Math.max(3, Math.floor((b.w - 8) / 6.6));
        const cut = (s) => (s.length > chars ? s.slice(0, chars - 1) + '…' : s);
        const tx = svgEl('text', { x: b.x + 5, y: b.y + 15, class: 'mc-sz-t' }); tx.textContent = cut(name);
        g.append(tx);
        const t2 = svgEl('text', { x: b.x + 5, y: b.y + 29, class: 'mc-sz-t2' }); t2.textContent = cut(sizeText + (n.placed ? ' ×' + n.placed : ''));
        g.append(t2);
      }
      g.addEventListener('click', () => { cur = i; pick(n); markPicked(); });
      g.addEventListener('dblclick', () => { cur = i; inside(i); });
      g.addEventListener('focus', () => { cur = i; boxEls.forEach((x, k) => { x.tabIndex = k === i ? 0 : -1; }); });
      svg.append(g); boxEls.push(g);
    });
    svg.addEventListener('keydown', onKey);
    mapBox.append(svg);
    total.textContent = t('mi.size.total', { size: bytes(tree.bytes) });
    total.dataset.szBytes = String(tree.bytes);
  }
  const markPicked = () => {
    boxes.forEach((b, i) => { const m = picked && (picked === b.node || (b.node.group && b.node.children.includes(picked))); boxEls[i].classList.toggle('is-picked', !!m); boxEls[i].setAttribute('aria-pressed', m ? 'true' : 'false'); });
    renderSide();
  };
  const focusBox = () => { if (cur !== null) boxEls[cur]?.focus(); };
  function inside(i) {
    const n = boxes[i]?.node;
    if (!n || !n.children.length) return;
    path = [...(path.length ? path : [tree]), n]; cur = 0; render(); focusBox();
  }
  function up() {
    if (path.length < 2) return;
    const left = path[path.length - 1];
    path = path.slice(0, -1);
    render();
    const i = boxes.findIndex((b) => b.node === left || (b.node.group && b.node.children.includes(left)));
    cur = i >= 0 ? i : 0; boxEls.forEach((x, k) => { x.tabIndex = k === cur ? 0 : -1; }); focusBox();
  }
  function onKey(e) {
    if (cur === null) return;
    const dir = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[e.key];
    if (dir) {
      e.preventDefault();
      const c = boxes[cur], cx = c.x + c.w / 2, cy = c.y + c.h / 2;
      let best = -1, bs = Infinity;
      boxes.forEach((b, i) => {
        if (i === cur) return;
        const dx = b.x + b.w / 2 - cx, dy = b.y + b.h / 2 - cy;
        const along = dx * dir[0] + dy * dir[1], across = Math.abs(dx * dir[1]) + Math.abs(dy * dir[0]);
        if (along <= 0.5) return;
        const s = along + across * 2;
        if (s < bs) { bs = s; best = i; }
      });
      if (best >= 0) { cur = best; boxEls[best].focus(); }
    } else if (e.key === 'Enter') { e.preventDefault(); inside(cur); }
    else if (e.key === 'Backspace') { e.preventDefault(); up(); }
    else if (e.key === ' ') { e.preventDefault(); pick(boxes[cur].node); markPicked(); }
  }

  function pick(n) {
    picked = n;
    say('');
    const ref = n.ref;
    if (ref && ref.t === 'def' && ref.id !== 'root' && ctx.select) {
      const r = ctx.select(ref.id);
      if (r) say(r.selected ? t('mi.size.where.done', { n: r.selected }) : '');
    }
  }

  // the side: what is picked, the actions, the largest things
  function renderSide() {
    side.replaceChildren();
    const box = el('div', { className: 'mc-sz-picked', dataset: { szPicked: '' } });
    if (picked) {
      box.append(el('p', {}, t('mi.size.picked', { name: label(picked), size: bytes(picked.bytes), share: pct(picked.bytes / tree.bytes) })));
      if (picked.placed !== undefined && picked.ref?.t === 'def') box.append(el('p', { className: 'mc-note', dataset: { szPlaced: String(picked.placed) } }, t('mi.size.where.top', { n: picked.placed })));
    } else box.append(el('p', { className: 'mc-note' }, t('mi.size.pick.none')));
    const acts = el('p', { className: 'mc-sz-acts' });
    const isDef = picked?.ref?.t === 'def' && picked.ref.id !== 'root';
    const where = el('button', { type: 'button', className: 'btn-line btn-sm-cc', title: t('mi.size.where.hint'), disabled: !isDef, dataset: { szWhere: '' } }, t('mi.size.where'));
    where.addEventListener('click', () => {
      const r = ctx.select(picked.ref.id);
      say(!r || !r.total ? t('mi.size.where.none') : r.selected === r.total ? t('mi.size.where.done', { n: r.total }) : t('mi.size.where.part', { n: r.total, m: r.selected }));
    });
    const purge = el('button', { type: 'button', className: 'btn-line btn-danger btn-sm-cc', title: t('mi.size.purge.hint'), dataset: { szPurge: '' } }, t('mi.size.purge'));
    purge.addEventListener('click', async () => {
      const n = ctx.purge();
      say(n ? t('mi.size.purge.done', { n }) : t('mi.size.purge.none'));
      if (n) { picked = null; await measure(true); }
    });
    acts.append(where, ' ', purge, ' ', el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { szRemeasure: '' }, onclick: () => measure(true) }, t('mi.size.measure')));
    box.append(acts);
    side.append(box);
    // the twenty largest
    let rows = largest(tree, 20);
    const cmp = { size: (a, b) => b.bytes - a.bytes, name: (a, b) => label(a).localeCompare(label(b)), kind: (a, b) => a.kind.localeCompare(b.kind) || b.bytes - a.bytes }[sort.col];
    rows = rows.sort((a, b) => cmp(a, b) * (sort.col === 'size' ? -sort.dir : sort.dir));
    const th = (col, key) => {
      const b = el('button', { type: 'button', className: 'mc-sz-sort', 'aria-label': t('mi.size.sort', { col: t(key) }), dataset: { szSort: col } }, t(key) + (sort.col === col ? (sort.dir > 0 ? ' ▲' : ' ▼') : ''));
      b.addEventListener('click', () => { sort = { col, dir: sort.col === col ? -sort.dir : (col === 'size' ? -1 : 1) }; renderSide(); });
      return el('th', { scope: 'col', 'aria-sort': sort.col === col ? (sort.dir > 0 ? 'ascending' : 'descending') : 'none' }, b);
    };
    side.append(el('h4', { className: 'mc-sz-h' }, t('mi.size.largest')),
      el('table', { className: 'mc-mi-table mc-sz-table', dataset: { szList: '' } },
        el('thead', {}, el('tr', {}, th('name', 'mi.size.col.name'), th('kind', 'mi.size.col.kind'), th('size', 'mi.size.col.size'), el('th', { scope: 'col' }, t('mi.size.col.share')))),
        el('tbody', {}, ...rows.map((n) => {
          const tr = el('tr', { tabindex: 0, className: n === picked ? 'is-picked' : '', dataset: { szRow: label(n) }, ...(n === picked ? { 'aria-selected': 'true' } : {}) },
            el('td', {}, label(n) + (n.placed > 1 ? ' ×' + n.placed : '')), el('td', {}, t('mi.size.kind.' + n.kind)), el('td', { className: 'tabular' }, bytes(n.bytes)), el('td', { className: 'tabular' }, pct(n.bytes / tree.bytes)));
          const go = () => mark(n);
          tr.addEventListener('click', go);
          tr.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
          return tr;
        }))));
  }
  /** A click on a row: go to the box's level and mark it (and select the thing when it is a definition). */
  function mark(n) {
    const c = chain(tree, n);
    if (!c) return;
    path = c.length > 1 ? c : [];
    cur = null;
    picked = n;
    if (n.ref?.t === 'def' && n.ref.id !== 'root' && ctx.select) ctx.select(n.ref.id);
    render();
    const i = boxes.findIndex((b) => b.node === n || (b.node.group && b.node.children.includes(n)));
    if (i >= 0) { cur = i; boxEls.forEach((x, k) => { x.tabIndex = k === i ? 0 : -1; }); }
  }

  function render() {
    if (!tree) return;
    if (!path.length) path = [tree];
    renderCrumbs(); renderMap(); renderSide();
    stat.textContent = status;
  }
  async function measure(again = false) {
    if (busy) return;
    busy = true;
    ctl?.abort();
    ctl = new AbortController();
    const mine = ctl;
    path = []; cur = null;
    mapBox.replaceChildren(el('p', { className: 'mc-note', dataset: { szWorking: '' } }, t('mi.size.working', { n: 0, total: model.defs.size })),
      el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { szCancel: '' }, onclick: () => mine.abort() }, t('mi.size.cancel')));
    side.replaceChildren(); crumbs.replaceChildren(); total.textContent = '';
    let k = 0;
    try {
      const r = await sizeTreeAsync(model, { head: ctx.fileHead() }, {
        signal: mine.signal, slice: 200,
        yieldFn: () => new Promise((res) => { k += 200; const w = mapBox.querySelector('[data-sz-working]'); if (w) w.textContent = t('mi.size.working', { n: Math.min(k, model.defs.size), total: model.defs.size }); setTimeout(res, 0); }),
      });
      if (!r) { mapBox.replaceChildren(el('p', { className: 'mc-note' }, t('mi.size.cancelled'))); tree = null; return; }
      tree = r;
      if (tree.empty) { mapBox.replaceChildren(el('p', { className: 'mc-note', dataset: { szEmpty: '' } }, t('mi.size.empty'))); crumbs.replaceChildren(); side.replaceChildren(); total.textContent = ''; legend.hidden = true; return; }
      legend.hidden = false;
      render();
      if (again) focusBox();
    } catch (e) {
      console.warn('size map failed', e);
      mapBox.replaceChildren(el('p', { className: 'mc-note' }, t('mi.size.cancelled')));
    } finally { busy = false; }
  }
  return { el: root, onShow: () => { picked = null; status = ''; measure(); }, onHide: () => { ctl?.abort(); }, measure };
}

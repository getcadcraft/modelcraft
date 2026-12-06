/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: result.message text for developers and Node tests; the page shows the keyed sentence app.pm.err.<code> chosen by the result code */
/**
 * photo-match.js — fit the 3D camera to a photograph. No DOM, no three.js.
 *
 * Written from the textbook relations of projective geometry (vanishing points of parallel lines,
 * calibration from two or three mutually square directions).
 *
 *   solvePhotoMatch(input) → { ok:true, eye, target, fov, up, roll, error, ... }
 *                          | { ok:false, code, message }
 *
 * input:
 *   width, height   picture size in pixels
 *   pairs           { x:[l1,l2], y:[l1,l2], z:[l1,l2] }  at least two of the three; a line is [[x0,y0],[x1,y1]]
 *                   in picture pixels (y runs down). x = red, y = green, z = blue (up).
 *   origin          [x,y] picture pixel of the model origin (required)
 *   fov             optional typed vertical lens angle (degrees); needed when a pair is parallel in the picture
 *   focalMm35       optional 35 mm-equivalent focal length instead of fov (the 36 x 24 frame: vertical fov
 *                   from 24 mm for landscape; the picture's longer side is 36 mm)
 *   scale           optional { a:[x,y], b:[x,y], axis:'x'|'y'|'z', length } — a segment lying on the axis line
 *                   through the origin, with its true length (model units)
 *   distance        eye to origin distance when no scale is given (default 10)
 *   flip            take the other of the two equally good readings (x and y turned half a turn about blue)
 *   parallelTolDeg  lines closer than this angle count as parallel (default 0.3)
 *
 * Maths is 64-bit throughout. Coordinates inside are relative to the picture centre, y up.
 * The camera has the principal point at the picture centre; with three pairs the solved principal point is
 * reported (`principal`, pixels from the centre) but not used to shift the view.
 */

const DEG = Math.PI / 180;
const AX = ['x', 'y', 'z'];

const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len3 = (a) => Math.hypot(a[0], a[1], a[2]);
const unit3 = (a) => { const l = len3(a); return [a[0] / l, a[1] / l, a[2] / l]; };
const neg3 = (a) => [-a[0], -a[1], -a[2]];

const fail = (code, message) => ({ ok: false, code, message });

/** Normalised homogeneous line through two points (a, b: unit normal, c: offset). */
function lineThrough(p, q) {
  const l = cross3([p[0], p[1], 1], [q[0], q[1], 1]);
  const n = Math.hypot(l[0], l[1]);
  if (!(n > 1e-12)) return null;
  return [l[0] / n, l[1] / n, l[2] / n];
}

/** Distance (pixels) of point p from line l. */
const distToLine = (l, p) => Math.abs(l[0] * p[0] + l[1] * p[1] + l[2]);

/** Vertical lens angle (degrees) from a 35 mm-equivalent focal length for a picture w × h. */
export function fovFromFocal35(mm, w, h) {
  const frameH = w >= h ? 24 : 36;
  return 2 * Math.atan(frameH / 2 / mm) / DEG;
}

export function focal35FromFov(fovDeg, w, h) {
  const frameH = w >= h ? 24 : 36;
  return frameH / 2 / Math.tan(fovDeg * DEG / 2);
}

function pairInfo(pair, w, h, tolDeg) {
  const toC = (p) => [p[0] - w / 2, h / 2 - p[1]];
  const l1 = lineThrough(toC(pair[0][0]), toC(pair[0][1]));
  const l2 = lineThrough(toC(pair[1][0]), toC(pair[1][1]));
  if (!l1 || !l2) return null;
  const v = cross3(l1, l2);            // (X, Y, W), W = sin(angle between the lines)
  const sinA = Math.abs(v[2]);
  const angle = Math.asin(Math.min(1, sinA)) / DEG;
  const infinite = angle < tolDeg;
  // image direction of the lines (mean of the two, with consistent sense)
  let d1 = [l1[1], -l1[0]], d2 = [l2[1], -l2[0]];
  if (d1[0] * d2[0] + d1[1] * d2[1] < 0) d2 = [-d2[0], -d2[1]];
  const dm = [d1[0] + d2[0], d1[1] + d2[1]];
  const dn = Math.hypot(dm[0], dm[1]) || 1;
  return {
    l1, l2, angle, infinite,
    vp: infinite ? null : [v[0] / v[2], v[1] / v[2]],
    dir: [dm[0] / dn, dm[1] / dn],
  };
}

export function solvePhotoMatch(input) {
  const w = +input.width, h = +input.height;
  if (!(w > 0 && h > 0)) return fail('size', 'The picture has no size.');
  if (!input.origin) return fail('origin', 'Set the origin point on the picture first.');
  const tol = input.parallelTolDeg ?? 0.3;
  const have = AX.filter((a) => input.pairs && input.pairs[a]);
  if (have.length < 2) return fail('pairs', 'Mark at least two pairs of guide lines (red and green).');

  const info = {};
  for (const a of have) {
    info[a] = pairInfo(input.pairs[a], w, h, tol);
    if (!info[a]) return fail('degenerate', 'A guide line has its two ends on the same spot.');
  }
  const [ia, ib] = have;                       // the two used for the rotation (x,y first)
  const fin = have.filter((a) => !info[a].infinite);

  // typed lens
  let fov = null;
  if (input.fov > 0) fov = +input.fov;
  else if (input.focalMm35 > 0) fov = fovFromFocal35(+input.focalMm35, w, h);
  if (fov != null && !(fov > 0.5 && fov < 170)) return fail('fov', 'The lens angle must be between 1 and 170 degrees.');

  let f, principal = [0, 0], pp = [0, 0], solvedFov = fov == null;
  const pa = info[ia], pb = info[ib];
  if (fov != null) {
    f = h / 2 / Math.tan(fov * DEG / 2);
  } else {
    if (fin.length < 2) {
      return fail('one-point',
        'Two of the guide-line pairs run parallel in the picture (one-point view), so the lens cannot be worked out from them. Type a lens angle or a 35 mm focal length.');
    }
    if (fin.length === 3) {
      const [v1, v2, v3] = AX.map((a) => info[a].vp);
      // principal point = orthocentre of the vanishing-point triangle
      const A = [[v2[0] - v3[0], v2[1] - v3[1]], [v1[0] - v3[0], v1[1] - v3[1]]];
      const B = [dot2(v1, A[0]), dot2(v2, A[1])];
      const det = A[0][0] * A[1][1] - A[0][1] * A[1][0];
      if (Math.abs(det) > 1e-9) {
        pp = [(B[0] * A[1][1] - A[0][1] * B[1]) / det, (A[0][0] * B[1] - B[0] * A[1][0]) / det];
      }
      const f2 = -((v1[0] - pp[0]) * (v2[0] - pp[0]) + (v1[1] - pp[1]) * (v2[1] - pp[1]));
      if (!(f2 > 0)) return fail('not-square', 'The three directions cannot be square to each other: check the lines are on the right edges.');
      f = Math.sqrt(f2);
      principal = pp;
    } else {
      const va = info[fin[0]].vp, vb = info[fin[1]].vp;
      const f2 = -(va[0] * vb[0] + va[1] * vb[1]);
      if (!(f2 > 0)) return fail('not-square', 'The two directions cannot be square to each other: the lines are on the wrong edges.');
      f = Math.sqrt(f2);
    }
  }

  // direction of an axis in camera coords (x right, y up, looking down -z)
  const centreDir = (inf) => (inf.infinite ? [inf.dir[0], inf.dir[1], 0] : unit3([inf.vp[0] - pp[0], inf.vp[1] - pp[1], -f]));
  const da = centreDir(pa), db = centreDir(pb);
  if (pa.infinite && pb.infinite && Math.abs(da[0] * db[1] - da[1] * db[0]) < 1e-3) {
    return fail('parallel', 'The two pairs run the same way in the picture: they must follow different edges.');
  }

  // candidate readings: sign of each of the two directions
  const cands = [];
  for (const sa of [1, -1]) for (const sb of [1, -1]) {
    const a = sa === 1 ? da : neg3(da);
    let b0 = sb === 1 ? db : neg3(db);
    const b = unit3(sub3(b0, a.map((x) => x * dot3(b0, a))));   // square to a
    if (!(len3(b) > 0.5) || Number.isNaN(b[0])) continue;
    const c = cross3(a, b);
    const cols = {};
    // right-handed: x × y = z, y × z = x, z × x = y
    const order = ia + ib;
    if (order === 'xy') { cols.x = a; cols.y = b; cols.z = c; }
    else if (order === 'xz') { cols.x = a; cols.z = b; cols.y = neg3(c); }
    else { cols.y = a; cols.z = b; cols.x = c; }       // 'yz'
    cands.push(cols);
  }
  if (!cands.length) return fail('parallel', 'The guide lines do not give two different directions.');
  const eps = 1e-9;
  const rank = (m) => [m.z[1] > eps ? 1 : 0, m.x[0] > eps ? 1 : 0, m.y[0] > eps ? 1 : 0];
  cands.sort((p, q) => {
    const rp = rank(p), rq = rank(q);
    for (let i = 0; i < 3; i++) if (rp[i] !== rq[i]) return rq[i] - rp[i];
    return 0;
  });
  const top = rank(cands[0])[0];
  const group = cands.filter((m) => rank(m)[0] === top);
  const M = group[input.flip && group.length > 1 ? 1 : 0];

  // origin ray
  const o = [input.origin[0] - w / 2, h / 2 - input.origin[1]];
  const ray = unit3([o[0] - pp[0], o[1] - pp[1], -f]);
  let D = input.distance > 0 ? +input.distance : 10;
  let scaled = false;

  const project = (Xc) => (Xc[2] < -1e-12 ? [pp[0] + f * Xc[0] / -Xc[2], pp[1] + f * Xc[1] / -Xc[2]] : null);

  if (input.scale && input.scale.length > 0) {
    const axis = M[input.scale.axis];
    if (!axis) return fail('scale', 'Pick the axis the scale segment runs along (red, green or blue).');
    // param s along the axis line through the origin at unit distance; solve from the image point
    const lineParam = (pt) => {
      const q = [pt[0] - w / 2, h / 2 - pt[1]];
      // orthogonally project onto the image line origin -> axis vanishing point
      const ap = project([ray[0] + axis[0] * 1e-6, ray[1] + axis[1] * 1e-6, ray[2] + axis[2] * 1e-6]);
      let dir = [ap[0] - o[0], ap[1] - o[1]];
      const dl = Math.hypot(dir[0], dir[1]);
      if (!(dl > 0)) return null;
      dir = [dir[0] / dl, dir[1] / dl];
      const tpar = (q[0] - o[0]) * dir[0] + (q[1] - o[1]) * dir[1];
      const qq = [o[0] + tpar * dir[0], o[1] + tpar * dir[1]];
      // f*(t.x + s A.x) / -(t.z + s A.z) = qq.x  (same for y); pick the better-conditioned coordinate
      let best = null;
      for (const c of [0, 1]) {
        const den = -qq[c] * axis[2] - f * axis[c];
        if (best == null || Math.abs(den) > Math.abs(best.den)) best = { c, den };
      }
      if (Math.abs(best.den) < 1e-12) return null;
      return (f * ray[best.c] + qq[best.c] * ray[2]) / best.den;
    };
    const sa = lineParam(input.scale.a), sb = lineParam(input.scale.b);
    if (sa == null || sb == null || Math.abs(sb - sa) < 1e-9) return fail('scale', 'The scale segment is too short or points straight at the camera.');
    D = input.scale.length / Math.abs(sb - sa);
    scaled = true;
  }

  const t = ray.map((x) => x * D);                       // origin in camera coords
  // M columns = world axes in camera coords; camera axes in world = rows of M
  const row = (r) => [M.x[r], M.y[r], M.z[r]];
  const camX = row(0), camY = row(1), camZ = row(2);
  const eye = [0, 0, 0];
  // eye = -M^T t, i.e. world coords of the camera centre: -(sum over world axis k of (column_k · t) e_k)
  eye[0] = -dot3(M.x, t); eye[1] = -dot3(M.y, t); eye[2] = -dot3(M.z, t);
  const look = neg3(camZ);
  const target = [eye[0] + look[0] * D, eye[1] + look[1] * D, eye[2] + look[2] * D];
  // roll: angle of the camera's up from the level up (world z), about the view direction
  const lv = cross3([0, 0, 1], camZ);
  const levelX = len3(lv) > 1e-9 ? unit3(lv) : [1, 0, 0];
  const levelY = cross3(camZ, levelX);
  const roll = Math.atan2(dot3(camX, levelY), dot3(camX, levelX)) / DEG;

  fov = 2 * Math.atan(h / 2 / f) / DEG;

  // quality: reprojection of each axis onto the marked lines
  const quality = { angles: {}, pixels: {} };
  let sum = 0, cnt = 0, worst = 0;
  for (const a of have) {
    quality.angles[a] = info[a].angle;
    const ax = M[a];
    let predVp = null, predDir;
    if (ax[2] < -1e-9 || ax[2] > 1e-9) {
      predVp = [pp[0] + f * ax[0] / -ax[2], pp[1] + f * ax[1] / -ax[2]];
    } else predDir = [ax[0], ax[1]];
    let e = 0, n = 0;
    for (const L of input.pairs[a]) {
      const c0 = [(L[0][0] + L[1][0]) / 2 - w / 2, h / 2 - (L[0][1] + L[1][1]) / 2];
      const pts = [L[0], L[1]].map((p) => [p[0] - w / 2, h / 2 - p[1]]);
      let ln;
      if (predVp) {
        // far vanishing points (axis nearly parallel to the picture) are better kept as a direction
        const d = [predVp[0] - c0[0], predVp[1] - c0[1]];
        ln = lineThrough(c0, [c0[0] + d[0] * 1, c0[1] + d[1] * 1]);
        if (Math.hypot(d[0], d[1]) < 1e-9) ln = null;
      } else ln = lineThrough(c0, [c0[0] + predDir[0], c0[1] + predDir[1]]);
      if (!ln) continue;
      for (const p of pts) { const dd = distToLine(ln, p); e += dd * dd; n++; worst = Math.max(worst, dd); }
    }
    quality.pixels[a] = n ? Math.sqrt(e / n) : 0;
    sum += e; cnt += n;
  }
  const rms = cnt ? Math.sqrt(sum / cnt) : 0;
  quality.rms = rms; quality.worst = worst;
  quality.principalOffset = Math.hypot(principal[0], principal[1]);
  // how strongly each pair converges: under a few degrees the vanishing point is poorly fixed
  quality.minAngle = Math.min(...have.map((a) => info[a].angle));

  return {
    ok: true,
    eye, target, fov, up: camY, roll, persp: true,
    distance: D, scaled, solvedFov, principal,
    focalPx: f, focalMm35: focal35FromFov(fov, w, h),
    axes: M,
    error: rms,
    quality,
    // Poor: lines that do not meet their own axes, a principal point far from the centre (three pairs), or a pair that barely converges.
    // With two pairs the calibration is exact by construction: only a third pair can show a cropped picture.
    good: rms < 3 && quality.principalOffset < 0.1 * Math.max(w, h) && (info[ia].infinite || quality.minAngle >= 2),
  };
}

function dot2(a, b) { return a[0] * b[0] + a[1] * b[1]; }

/** Project a world point through a solved camera to picture pixels (y down); null behind the eye. */
export function projectSolved(sol, w, h, p) {
  const z = unit3(sub3(sol.eye, sol.target));
  const x = unit3(cross3(sol.up, z));
  const y = cross3(z, x);
  const d = sub3(p, sol.eye);
  const cx = dot3(d, x), cy = dot3(d, y), cz = dot3(d, z);
  if (cz >= -1e-12) return null;
  const f = h / 2 / Math.tan(sol.fov * DEG / 2);
  return [w / 2 + f * cx / -cz, h / 2 - f * cy / -cz];
}

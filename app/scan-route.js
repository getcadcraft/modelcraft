/* SPDX-License-Identifier: Apache-2.0 */
/**
 * scan-route.js — point cloud scans that File > Import or a drop brings in go to the Point clouds add-on (MW.974). With the add-on
 * off it is offered; with the add-on not there the Library is. A PLY with faces is a mesh and stays ModelCraft's own import.
 */
const SCANS = /\.(las|laz|e57|xyz|pts|pcd|ptx)$/i;
export const LIBRARY_PAGE = '/library/addons/pointcloud';

/** A dropped or picked file arrives as the host's wrapper, whose file() holds the real one; the file inputs give the File itself. */
const asFile = async (f) => (f && typeof f.file === 'function' ? f.file() : f);

/** Is this file a Gaussian splat capture? (.splat, .spz, .ksplat, or a PLY whose header names scale_0, rot_0 and opacity and has no faces) */
export async function isSplat(file) {
  const f = await asFile(file);
  if (!f || typeof f.name !== 'string') return false;
  return (await import('./io/meshfmt/read-splat.js')).isSplatFile(f);
}

/** Is this file a point cloud? (a PLY only when its header declares no faces; a splat capture is isSplat, below) */
export async function isScan(file) {
  const name = (file && file.name) || '';
  if (SCANS.test(name)) return true;

  if (!/\.ply$/i.test(name)) return false;
  file = await asFile(file);
  if (typeof file?.slice !== 'function') return false;
  const head = new TextDecoder('latin1').decode(await file.slice(0, 65536).arrayBuffer()), end = head.indexOf('end_header');
  if (!head.startsWith('ply') || end < 0) return false;
  const faces = /^element\s+(face|tristrips)\s+(\d+)/m.exec(head.slice(0, end));
  return !faces || +faces[2] === 0;
}

async function addonReady() {
  for (let i = 0; i < 100 && !window.ccPointCloud?.openScan; i++) await new Promise((r) => setTimeout(r, 100));
  return window.ccPointCloud?.openScan ? window.ccPointCloud : null;
}

/** Open the scan in the add-on, offering to switch it on or to fetch it first. → true when a cloud opened. */
export async function openScanFile(file, { t, ask, print, open = (u) => window.open(u, '_blank', 'noopener') }) {
  if (!window.ccPointCloud?.openScan) {
    const listed = window.ccAddons?.list?.().find((a) => a.id === 'pointcloud');
    const key = listed ? 'on' : 'add';
    const answer = await ask({
      title: t('app.scan.title'), text: t('app.scan.' + key + '.text', { file: file.name }),
      buttons: [['cancel', t('app.scan.cancel'), 'btn-line'], ['go', t('app.scan.' + key + '.go'), 'btn-plot']], focus: 'go',
    });
    if (answer !== 'go') { print(t('app.scan.not', { file: file.name })); return false; }
    if (!listed) { open(LIBRARY_PAGE); print(t('app.scan.added', { file: file.name })); return false; }
    await window.ccAddons.loader.setEnabled('pointcloud', true);
  }
  const addon = await addonReady();
  if (!addon) { print(t('app.scan.not', { file: file.name })); return false; }
  return !!(await addon.openScan(await asFile(file)));
}

/**
 * A splat capture: opened as true splats by the add-on when it is on, or after the person switches it on; with the add-on off and Cancel, or not added at all,
 * nothing is done here and the import goes its old way (colored marks). → true when the add-on opened it.
 */
export async function openSplatFile(file, { t, ask, print }) {
  if (!window.ccPointCloud?.openSplat) {
    const listed = window.ccAddons?.list?.().find((a) => a.id === 'pointcloud');
    if (!listed) return false;
    const answer = await ask({
      title: t('app.splat.title'), text: t('app.splat.on.text', { file: file.name }),
      buttons: [['cancel', t('app.splat.marks'), 'btn-line'], ['go', t('app.splat.on.go'), 'btn-plot']], focus: 'go',
    });
    if (answer !== 'go') return false;
    await window.ccAddons.loader.setEnabled('pointcloud', true);
  }
  for (let i = 0; i < 100 && !window.ccPointCloud?.openSplat; i++) await new Promise((r) => setTimeout(r, 100));
  if (!window.ccPointCloud?.openSplat) { print(t('app.scan.not', { file: file.name })); return false; }
  return !!(await window.ccPointCloud.openSplat(await asFile(file)));
}

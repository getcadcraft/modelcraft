/* SPDX-License-Identifier: Apache-2.0 */
/**
 * scan-route.js — point cloud scans that File > Import or a drop brings in go to the Point clouds add-on (MW.974). With the add-on
 * off it is offered; with the add-on not there the Library is. A PLY with faces is a mesh and stays ModelCraft's own import.
 */
const SCANS = /\.(las|laz|e57|xyz|pts|pcd|ptx)$/i;
export const LIBRARY_PAGE = '/library/addons/pointcloud';

/** Is this file a point cloud? (a PLY only when its header declares no faces) */
export async function isScan(file) {
  const name = (file && file.name) || '';
  if (SCANS.test(name)) return true;
  if (!/\.ply$/i.test(name) || typeof file.slice !== 'function') return false;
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
  return !!(await addon.openScan(file));
}

/* SPDX-License-Identifier: Apache-2.0 */
/** sc-worker.js — makes one stored body of a .sc design ready to show (sc/build.js; the same worker PartCraft runs). */
import { buildBody, transferables } from './sc/build.js';

self.onmessage = (e) => {
  const { id, bytes, quality, matrix } = e.data;
  const result = buildBody(new Uint8Array(bytes), { quality, matrix });
  self.postMessage({ id, result }, result.error ? [] : transferables(result));
};
self.postMessage({ ready: true });

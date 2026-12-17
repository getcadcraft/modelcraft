/* SPDX-License-Identifier: Apache-2.0 */
/** exact-3dm.js — MW.947: a .3dm file's curves and surfaces as a Surfaces patch set (./io/3dm/ reads the file, ./nurbs/from3dm.js converts). */
import { read3dm } from './io/3dm/index.js';
import * as G from './io/3dm/geom.js';

/** `file` = a File or a host file (bytes() or arrayBuffer()), or the bytes. → { doc, report } */
export async function exactFrom3dm(N, file) {
  const bytes = file instanceof Uint8Array ? file : file.bytes ? await file.bytes() : new Uint8Array(await file.arrayBuffer());
  return N.from3dm.from3dm(read3dm(bytes), G);
}

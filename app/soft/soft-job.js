/* SPDX-License-Identifier: Apache-2.0 */
/**
 * soft/soft-job.js — a fine soft-object skin made in compute's pool (mesh/mod-eval.js; pool API: docs/apps/compute.md § pool).
 *   skin({soft, fineness}) → meshSoft's typed arrays
 */
import { meshSoft } from './mesher.js';

export function skin(args) { return meshSoft(args.soft, { fineness: args.fineness }); }

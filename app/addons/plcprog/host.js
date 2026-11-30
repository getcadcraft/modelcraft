/* SPDX-License-Identifier: Apache-2.0 */
/** host.js — the PLC programming add-on's adapter for ModelCraft (0.12 EC.18): the panel only; nothing is drawn into the model. */
export function makeHost(api) { return { id: 'modelcraft', notes: [api.t('plcprog.model.note')], actions: [] }; }

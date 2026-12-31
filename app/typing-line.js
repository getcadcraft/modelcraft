/* SPDX-License-Identifier: Apache-2.0 */
/**
 * typing-line.js: the status line with the value box, shown while a size is typed. In a narrow window or on a phone the shell
 * folds that line behind the bar's Status button (html.cc-st-closed) and hides it over an on-screen keyboard (html.cc-kbd); the
 * Focus style has no status line, and Preview draws it only for a running tool. A box that is not drawn cannot take the typing:
 * of "50mm" only the "5" got there, and the "m" was the Move key. The mark is-typing on the app's root draws the line
 * (modelcraft.css) while the box has the typing, and after Enter for as long as the line has an answer to show.
 *
 *   mountTypingLine({ root, ui: { vcb, vcbForm, msg } }) → { focus() }   focus(): draws the line, then gives the box the typing
 */
export function mountTypingLine({ root, ui }) {
  const { vcb, vcbForm, msg } = ui, doc = root.ownerDocument;
  let entered = false;   // Enter was pressed on something typed
  const show = (on) => root.classList.toggle('is-typing', on);
  const typing = () => vcbForm.contains(vcb.ownerDocument.activeElement);   // still so while another window is in front
  vcbForm.addEventListener('focusin', () => show(true));
  vcbForm.addEventListener('submit', () => { entered = !!vcb.value.trim(); });   // context-menu-ui.js then hands the value to the tool and leaves the box
  vcbForm.addEventListener('focusout', (e) => {
    if (typing() || vcbForm.contains(e.relatedTarget)) return;   // to the letters button beside the box
    show(entered && !!msg.textContent);
    entered = false;
  });
  // the answer goes with the next key, or the next press beside the line
  const next = (e) => { if (!typing() && !(e.type === 'pointerdown' && vcbForm.parentElement.contains(e.target))) show(false); };
  doc.addEventListener('pointerdown', next, true);
  doc.addEventListener('keydown', next, true);
  return { focus() { show(true); vcb.focus(); if (!typing()) show(false); } };
}

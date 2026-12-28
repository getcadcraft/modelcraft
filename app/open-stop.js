/* SPDX-License-Identifier: Apache-2.0 */
/**
 * open-stop.js: the two small helpers of "Stop while a file is opening" (0.16). The card itself is app-busy.js.
 *   await painted()                 one frame has been drawn (so a new stage line is on screen before the page is held), and a
 *                                   click on Stop that was waiting has been handled. Never waits on a hidden tab for long.
 *   await orStopped(job, promise)   the promise's value, or a rejection with `openStopped` the moment Stop is pressed
 *   throwIfStopped(job)
 */
export const painted = () => new Promise((done) => {
  let over = false;
  const end = () => { if (!over) { over = true; done(); } };
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => setTimeout(end, 0));
  setTimeout(end, 200);
});

export const stoppedError = () => Object.assign(new Error('stopped'), { openStopped: true });

export function throwIfStopped(job) { if (job.signal.aborted) throw stoppedError(); }

export function orStopped(job, promise) {
  return new Promise((resolve, reject) => {
    const stop = () => reject(stoppedError());
    if (job.signal.aborted) { promise.catch(() => {}); stop(); return; }   // the read it was given may still fail: that is heard by nobody else
    job.signal.addEventListener('abort', stop, { once: true });
    promise.then(resolve, reject).finally(() => job.signal.removeEventListener('abort', stop));
  });
}

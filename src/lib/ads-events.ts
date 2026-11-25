/** A Capacitor listener handle. Removed only after the event, or on cancel. */
export interface ListenerHandle {
  remove: () => void | Promise<void>;
}

/**
 * Registers a one-shot listener and removes it when the event fires.
 *
 * Do not remove the handle in the same `.then` that receives it: that drops
 * the listener before the ad can close, and the waiting promise never settles.
 */
export function bindUntil(
  addListener: (cb: () => void) => Promise<ListenerHandle>,
): { promise: Promise<void>; cancel: () => void } {
  let handle: ListenerHandle | null = null;
  let done = false;

  const cleanup = () => {
    const current = handle;
    handle = null;
    if (current) void current.remove();
  };

  let resolvePromise: () => void = () => {};
  const promise = new Promise<void>((resolve) => {
    resolvePromise = resolve;
    void addListener(() => {
      if (done) return;
      done = true;
      cleanup();
      resolve();
    }).then((next) => {
      if (done) {
        void next.remove();
        return;
      }
      handle = next;
    });
  });

  return {
    promise,
    cancel: () => {
      if (done) return;
      done = true;
      cleanup();
      resolvePromise();
    },
  };
}

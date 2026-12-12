type PublishContext = {
  signal: AbortSignal;
  isCurrent: () => boolean;
  beginWrite: () => boolean;
};

export function createThumbnailScheduler(publish: (context: PublishContext) => Promise<void>) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let active: AbortController | undefined;
  let online = false;
  let dirty = false;
  let disposed = false;
  let revision = 0;
  let changedAt = 0;
  let lastWrite = -Infinity;

  function schedule() {
    clearTimeout(timer);
    if (disposed || !online || !dirty || active) return;
    const due = Math.max(changedAt + 3_000, lastWrite + 30_000);
    timer = setTimeout(run, Math.max(0, due - Date.now()));
  }

  function run() {
    if (disposed || !online || !dirty || active) return;
    const controller = new AbortController();
    const started = revision;
    active = controller;
    dirty = false;
    const isCurrent = () => online && !controller.signal.aborted && started === revision;
    void publish({
      signal: controller.signal,
      isCurrent,
      beginWrite() {
        if (!isCurrent()) return false;
        lastWrite = Date.now();
        return true;
      },
    }).catch(() => {
      // A thumbnail failure must not affect the editor.
    }).finally(() => {
      active = undefined;
      schedule();
    });
  }

  return {
    changed() {
      dirty = true;
      revision += 1;
      changedAt = Date.now();
      schedule();
    },
    setOnline(value: boolean) {
      if (online === value) return;
      online = value;
      if (!online && active) {
        active.abort();
        dirty = true;
      }
      if (online && dirty) changedAt = Date.now();
      schedule();
    },
    dispose() {
      disposed = true;
      clearTimeout(timer);
      active?.abort();
    },
  };
}

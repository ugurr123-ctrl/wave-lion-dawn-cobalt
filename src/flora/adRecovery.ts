// One delayed recovery per owner. A successful load or owner teardown cancels
// pending work; repeated failure callbacks cannot generate extra ad requests.
export function oneDelayedRecovery(run: () => void, delayMs: number) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let used = false;
  return {
    schedule() {
      if (used || timer !== undefined) return;
      timer = setTimeout(() => {
        timer = undefined;
        used = true;
        run();
      }, delayMs);
    },
    cancel() {
      if (timer !== undefined) clearTimeout(timer);
      timer = undefined;
    },
  };
}

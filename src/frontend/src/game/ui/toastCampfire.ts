/** The survival canvas mounts feedback in an accessible DOM layer. */
export function createCampfireToastManager(target: HTMLElement) {
  let timeout: ReturnType<typeof setTimeout> | undefined;
  function clear() {
    clearTimeout(timeout);
    target.textContent = "";
    target.hidden = true;
  }
  return {
    show(text: string, speaker?: string) {
      clear();
      target.hidden = false;
      target.textContent = speaker ? `${speaker} · ${text}` : text;
      timeout = setTimeout(clear, 8500);
    },
    clear,
  };
}

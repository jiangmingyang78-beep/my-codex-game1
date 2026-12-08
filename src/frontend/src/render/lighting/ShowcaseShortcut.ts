export function installShowcaseShortcut(
  reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches,
) {
  let disposed = false;
  let loading = false;
  let modal: { close(): void } | undefined;

  async function open() {
    if (loading || disposed) return;
    loading = true;
    try {
      const { openShowcase } = await import("./TextureShowcaseOverlay");
      if (!disposed)
        modal = openShowcase(() => {
          modal = undefined;
        }, reducedMotion);
    } catch (error) {
      console.warn("Texture and lighting showcase could not open.", error);
    } finally {
      loading = false;
    }
  }

  function onKey(event: KeyboardEvent) {
    if (event.key !== "F9" || (import.meta.env.DEV && event.defaultPrevented))
      return;
    event.preventDefault();
    if (event.repeat) return;
    if (modal) modal.close();
    else void open();
  }

  window.addEventListener("keydown", onKey);
  if (new URLSearchParams(location.search).get("atlas") === "1") void open();
  return () => {
    disposed = true;
    window.removeEventListener("keydown", onKey);
    modal?.close();
  };
}

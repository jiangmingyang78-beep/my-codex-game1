import Phaser from "phaser";

export const ADVENTURE_VIEWPORT = { width: 400, height: 225 } as const;

export function fitAdventureViewport(scale: Phaser.Scale.ScaleManager) {
  const host = scale.parent;
  if (!host) return () => {};

  const { width, height } = ADVENTURE_VIEWPORT;
  const originalMode = scale.scaleMode;
  const originalCenter = scale.autoCenter;
  const fit = () => {
    const available = Math.min(
      host.clientWidth / width,
      host.clientHeight / height,
    );
    if (available <= 0) return;
    const factor = available < 1 ? available : Math.floor(available);
    if (factor === scale.zoom) scale.refresh();
    else scale.setZoom(factor);
  };

  scale.scaleMode = Phaser.Scale.NONE;
  scale.autoCenter = Phaser.Scale.CENTER_BOTH;
  scale.resize(width, height);
  fit();
  const observer = new ResizeObserver(fit);
  observer.observe(host);

  return () => {
    observer.disconnect();
    scale.scaleMode = originalMode;
    scale.autoCenter = originalCenter;
    scale.canvas.style.marginLeft = "";
    scale.canvas.style.marginTop = "";
    scale.setParentSize(host.clientWidth, host.clientHeight);
    scale.setZoom(1);
  };
}

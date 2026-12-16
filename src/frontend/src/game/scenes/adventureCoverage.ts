import { CoverageGrid } from "@/shared/coverageGrid";
import { fixtureRadius, forEachFireSource } from "@/systems/campCircle";
import { countOf } from "@/systems/inventory";
import Phaser from "phaser";
import type { RunSession } from "../session/RunSession";

export class AdventureCoverage {
  private readonly graphic: Phaser.GameObjects.Graphics;
  private readonly status = document.createElement("div");
  private readonly touchButton = document.createElement("button");
  private readonly grid: CoverageGrid;
  private readonly tile: number;
  private readonly sockets;
  private readonly mouse = new Phaser.Math.Vector2();
  private readonly sources: { x: number; y: number; range: number }[] = [];
  private used = 0;
  private enabled = false;
  private mode: "auto" | "light" | "off" = "auto";
  private dirty = true;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly session: RunSession,
    parent: HTMLElement,
  ) {
    const { world } = session.sys;
    this.tile = world.tileSize;
    this.grid = new CoverageGrid(
      world.widthTiles,
      world.heightTiles,
      this.tile,
    );
    this.sockets = world.objectList.filter(
      (object) => object.kind === "relay_socket",
    );
    this.graphic = scene.add.graphics().setDepth(2).setVisible(false);
    this.status.className = "coverage-status";
    this.status.setAttribute("role", "status");
    this.status.hidden = true;
    this.touchButton.type = "button";
    this.touchButton.className = "touch-transparency adventure-coverage-touch";
    this.touchButton.textContent = "Coverage";
    this.touchButton.setAttribute("aria-pressed", "false");
    this.touchButton.addEventListener("click", this.cycle);
    parent.append(this.status, this.touchButton);
    window.addEventListener("keydown", this.key);
  }

  private readonly key = (event: KeyboardEvent) => {
    if (
      event.code !== "KeyH" ||
      event.repeat ||
      event.defaultPrevented ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey
    )
      return;
    this.cycle();
  };

  private readonly cycle = () => {
    if (!this.enabled || document.querySelector("dialog[open]")) return;
    this.mode = this.mode === "light" ? "off" : "light";
    this.touchButton.setAttribute(
      "aria-pressed",
      String(this.mode === "light"),
    );
    this.status.textContent =
      this.mode === "light" ? "Light coverage · H" : "Coverage off · H";
    this.status.hidden = false;
    this.dirty = true;
  };

  private readonly accept = (x: number, y: number, range: number) => {
    const i = this.used++;
    const previous = this.sources[i];
    if (!previous) {
      this.sources[i] = { x, y, range };
      this.dirty = true;
    } else if (
      previous.x !== x ||
      previous.y !== y ||
      previous.range !== range
    ) {
      previous.x = x;
      previous.y = y;
      previous.range = range;
      this.dirty = true;
    }
  };

  private preview(): void {
    const { state, sys } = this.session;
    const pointer = this.scene.input.activePointer;
    if (
      !countOf(state.inventory, "relay_kit") ||
      !pointer.event ||
      pointer.wasTouch ||
      !this.scene.game.canvas.matches(":hover")
    )
      return;
    this.scene.cameras.main.getWorldPoint(pointer.x, pointer.y, this.mouse);
    for (const socket of this.sockets) {
      if (state.changesByObjectId[socket.id]?.lit) continue;
      if (
        Math.abs(socket.x - this.mouse.x) <= this.tile / 2 &&
        Math.abs(socket.y - this.mouse.y) <= this.tile / 2
      ) {
        this.accept(socket.x, socket.y, fixtureRadius(socket.kind, sys));
        return;
      }
    }
  }

  update(enabled: boolean): void {
    this.enabled = enabled;
    const touchHidden = !enabled;
    const statusHidden = this.mode === "auto" || !enabled;
    if (this.touchButton.hidden !== touchHidden)
      this.touchButton.hidden = touchHidden;
    if (this.status.hidden !== statusHidden) this.status.hidden = statusHidden;
    if (!enabled || this.mode === "off") {
      if (this.graphic.visible) this.graphic.setVisible(false);
      return;
    }
    const previousUsed = this.used;
    this.used = 0;
    if (this.mode === "light")
      forEachFireSource(this.session.state, this.session.sys, this.accept);
    this.preview();
    const visible = this.used > 0;
    if (this.graphic.visible !== visible) this.graphic.setVisible(visible);
    if (!this.dirty && previousUsed === this.used) return;
    this.dirty = false;
    this.grid.clear(0, 0);
    this.graphic.clear();
    for (let i = 0; i < this.used; i++) {
      const source = this.sources[i];
      this.grid.add(source.x, source.y, source.range, 0);
    }
    this.grid.paint(this.paintTile);
  }

  private readonly paintTile = (
    x: number,
    y: number,
    color: number,
    alpha: number,
  ) => {
    this.graphic
      .fillStyle(color, alpha)
      .fillRect(
        x * this.tile + 1,
        y * this.tile + 1,
        this.tile - 1,
        this.tile - 1,
      );
  };

  destroy(): void {
    window.removeEventListener("keydown", this.key);
    this.status.remove();
    this.touchButton.remove();
    this.graphic.destroy();
  }
}

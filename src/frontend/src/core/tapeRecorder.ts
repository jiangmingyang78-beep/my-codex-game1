import type { CommandTape } from "./commandTape";
import { type Input, packMove, quantizeAxis } from "./commandTapeInput";
import { simFeatures } from "./features/featureRegistry";
import type { TickObserver } from "./simulation";
import type { Command, Systems } from "./types";

function copyCommand(cmd: Command): Command {
  return cmd.type === "INK_GESTURE_CAST" ? structuredClone(cmd) : { ...cmd };
}

export class TapeRecorder implements TickObserver {
  movement = packMove(0, 0);
  view: Systems["spawnView"];
  constructor(
    readonly tape: CommandTape,
    readonly completed: (tick: number) => void,
  ) {}

  input(tick: number, input: Input, commands: readonly Command[]) {
    const move = packMove(quantizeAxis(input.moveX), quantizeAxis(input.moveY));
    const { entries } = this.tape;
    if (move !== this.movement) {
      entries.push([tick, "move", move]);
      this.movement = move;
    }
    if (input.attackPressed) entries.push([tick, "attack", null]);
    if (input.dashPressed) entries.push([tick, "dash", null]);
    if (input.interactPressed) entries.push([tick, "interact", null]);
    if (input.inkAction) entries.push([tick, "ink", input.inkAction]);
    if (
      input.featureAction &&
      simFeatures.accepts(input.featureAction.id, input.featureAction.action)
    ) {
      const { id, action } = input.featureAction;
      if (id === "ink")
        entries.push([tick, "ink", action as NonNullable<Input["inkAction"]>]);
      else entries.push([tick, "feature", input.featureAction]);
    }
    if (input.torchStancePressed)
      entries.push([tick, "stance", input.torchStancePressed]);
    if (input.itemId) entries.push([tick, "item", input.itemId]);
    for (const cmd of commands)
      entries.push([tick, "command", copyCommand(cmd)]);
  }
  spawnView(tick: number, v: Systems["spawnView"]) {
    const prev = this.view;
    if (
      prev?.x === v?.x &&
      prev?.y === v?.y &&
      prev?.width === v?.width &&
      prev?.height === v?.height
    )
      return;
    this.view = v && { ...v };
    this.tape.entries.push([tick, "view", this.view ?? null]);
  }
  panel(tick: number, cmd: Command) {
    this.tape.entries.push([tick, "panel", copyCommand(cmd)]);
  }
}

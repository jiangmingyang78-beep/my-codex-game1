type Direction = readonly [x: number, y: number];

/** Scene-polled, separate from Phaser keyboard bindings and save state. */
export class TouchInput {
  private readonly directions = new Map<number, Direction>();
  private dashPending = false;
  private attackPending = false;
  private readonly attackers = new Set<number>();

  hold(pointer: number, direction: Direction): void {
    this.directions.set(pointer, direction);
  }

  release(pointer: number): void {
    this.directions.delete(pointer);
    this.attackers.delete(pointer);
  }

  holdAttack(pointer: number): void {
    this.attackers.add(pointer);
    this.attackPending = true;
  }

  queueDash(): void {
    this.dashPending = true;
  }

  poll() {
    let x = 0;
    let y = 0;
    for (const [dx, dy] of this.directions.values()) {
      x += dx;
      y += dy;
    }
    const dash = this.dashPending;
    this.dashPending = false;
    const attack = this.attackPending || this.attackers.size > 0;
    this.attackPending = false;
    return { x: Math.sign(x), y: Math.sign(y), dash, attack };
  }

  clear(): void {
    this.directions.clear();
    this.attackers.clear();
    this.attackPending = false;
    this.dashPending = false;
  }
}

export const touchInput = new TouchInput();

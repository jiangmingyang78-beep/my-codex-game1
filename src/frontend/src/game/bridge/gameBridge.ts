export interface DevEnemyOption {
  id: string;
  name: string;
}

export interface DevCommands {
  listEnemies(): DevEnemyOption[];
  isGodMode(): boolean;
  grantAllGear(): void;
  restoreAndReset(): void;
  simulateHit(): void;
  togglePhase(): void;
  toggleGodMode(): boolean;
  spawnEnemy(enemyId: string): boolean;
  clearEnemies(): void;
}

/** Eternal Mode loadout actions, bound by the game scene only during an eternal run. */
export interface EternalCommands {
  toggleEquipment(itemId: string): void;
  setLoadoutMode(mode: "standard" | "free"): void;
  selectAllEquipment(): void;
  clearEquipment(): void;
  startCombat(): void;
}

/** Actions the React UI can request. Scenes bind the ones they own and unbind on shutdown. */
export interface GameCommands {
  selectHero(heroId: string): void;
  newGame(difficultyContractIds?: readonly string[]): void;
  newEternal(): void;
  continueGame(): void;
  pause(): void;
  resume(): void;
  save(): Promise<boolean>;
  toTitle(discardUnsaved?: boolean): Promise<boolean>;
  restart(): void;
  viewRecipe(recipeId: string): void;
  craft(recipeId: string, batch?: boolean): void;
  quickUse(slot: number): void;
  interact(): void;
  attack(): void;
  selectBoon(id: string): void;
  openCraft(): void;
  closeCraft(): void;
  dev?: DevCommands;
  eternal?: EternalCommands;
}

type PageCommands = Pick<
  GameCommands,
  "selectHero" | "newGame" | "newEternal" | "continueGame" | "toTitle"
>;

const noop = (): void => undefined;

function idleCommands(): GameCommands {
  return {
    selectHero: noop,
    newGame: noop,
    newEternal: noop,
    continueGame: noop,
    pause: noop,
    resume: noop,
    save: async () => false,
    toTitle: async () => false,
    restart: noop,
    viewRecipe: noop,
    craft: noop,
    quickUse: noop,
    interact: noop,
    attack: noop,
    selectBoon: noop,
    openCraft: noop,
    closeCraft: noop,
    dev: undefined,
    eternal: undefined,
  };
}

type Release = () => void;

export class GameBridge {
  readonly commands = idleCommands();
  private readonly defaults = idleCommands();
  private readonly bindings = new Map<Partial<GameCommands>, Release | null>();
  private readonly listeners = new Set<() => void>();
  private unmount: Release | null = null;
  private cancelPending: Release | null = null;
  private reachedTitle = false;

  get hasReachedTitle(): boolean {
    return this.reachedTitle;
  }

  markTitleReady(): void {
    this.reachedTitle = true;
  }

  setPageCommands(handlers: PageCommands): void {
    Object.assign(this.defaults, handlers);
    this.refreshCommands();
  }

  private refreshCommands(): void {
    Object.assign(this.commands, this.defaults);
    for (const handlers of this.bindings.keys())
      Object.assign(this.commands, handlers);
  }

  bindCommands(handlers: Partial<GameCommands>): Release {
    const binding = { ...handlers };
    for (const key of Object.keys(binding) as (keyof GameCommands)[])
      if (binding[key] === undefined) delete binding[key];
    this.bindings.set(binding, this.unmount);
    this.refreshCommands();
    return () => {
      if (this.bindings.delete(binding)) this.refreshCommands();
    };
  }

  /** Read the caller's snapshot when its UI store publishes a change. */
  subscribeUi<State>(
    read: () => State,
    listener: (state: State) => void,
  ): Release {
    const notify = () => listener(read());
    this.listeners.add(notify);
    return () => this.listeners.delete(notify);
  }

  notifyUiChanged(): void {
    for (const notify of this.listeners) notify();
  }

  /** Only one run can be awaiting scene attachment on this bridge. */
  createRunHandoff<Run>() {
    let pending: { run: Run; timer: ReturnType<typeof setTimeout> } | null =
      null;
    const discard = () => {
      if (!pending) return;
      clearTimeout(pending.timer);
      pending = null;
      this.cancelPending = null;
    };

    return {
      get current(): Run | null {
        return pending === null ? null : pending.run;
      },
      stage: (run: Run, onTimeout: () => void, timeoutMs = 5000): void => {
        this.cancelPending?.();
        const timer = setTimeout(() => {
          if (pending?.timer !== timer) return;
          try {
            onTimeout();
          } finally {
            if (pending?.timer === timer) discard();
          }
        }, timeoutMs);
        pending = { run, timer };
        this.cancelPending = discard;
      },
      take(): Run | null {
        const run = pending === null ? null : pending.run;
        discard();
        return run;
      },
      discard,
    };
  }

  clearGameCommands(): void {
    if (!this.unmount) return;
    for (const [binding, owner] of this.bindings)
      if (owner === this.unmount) this.bindings.delete(binding);
    this.refreshCommands();
  }

  /** A replacement host retires its predecessor before acquiring page resources. */
  mountGame(cleanup: Release): Release {
    this.unmount?.();
    this.reachedTitle = false;
    const release = () => {
      if (this.unmount !== release) return;
      this.clearGameCommands();
      this.unmount = null;
      this.reachedTitle = false;
      this.cancelPending?.();
      cleanup();
    };
    this.unmount = release;
    return release;
  }

  /** Full bridge reset. Host disposal alone preserves page subscriptions and defaults. */
  reset(): void {
    this.unmount?.();
    this.cancelPending?.();
    this.bindings.clear();
    this.reachedTitle = false;
    this.refreshCommands();
    this.listeners.clear();
  }
}

export function createGameBridge(): GameBridge {
  return new GameBridge();
}

export const defaultGameBridge = createGameBridge();

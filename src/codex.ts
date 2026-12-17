export type LoadoutStorage = Pick<Storage, "getItem" | "setItem">;
export type ElementId = keyof typeof INSCRIPTIONS;

export const CODEX_POWER = 1.75;
export const CODEX_KEY = "spellbook-astral-codex-v1";
export const INSCRIPTIONS = {
  fire: {
    skill: "fireball",
    title: "Fireball",
    familiar: "Phoenix",
    color: "#fb5325",
    verse: "A sun beneath the ash",
  },
  water: {
    skill: "whip",
    title: "Water Whip",
    familiar: "Leviathan",
    color: "#159edf",
    verse: "A tide on silken thread",
  },
  earth: {
    skill: "spike",
    title: "Rock Spike",
    familiar: "Stag",
    color: "#f39626",
    verse: "A mountain wakes below",
  },
  wind: {
    skill: "wind-push",
    title: "Wind Push",
    familiar: "Sylph",
    color: "#27ceb0",
    verse: "A feather cleaves the sky",
  },
  lightning: {
    skill: "lightning-bolt",
    title: "Lightning",
    familiar: "Kirin",
    color: "#a072ff",
    verse: "A storm between the stars",
  },
} as const;
const initial = Object.keys(INSCRIPTIONS) as ElementId[];
const clamp = (a: number): number => Math.max(0, Math.min(1, a));

/** A movable skill index, independent bookmarks and a reversible, overlapping fan of leaves.
 * A double-sided illustrated frontispiece separates the two chapters after skill III.
 * The large jump I → V therefore travels five physical leaves, not five spells. */
export class AstralCodex {
  private order = initial.slice();
  private keys = [1, 2, 3, 4, 5];
  private index = 0;
  private elapsed = 0;
  private readonly from = initial.map(() => 0);
  private readonly delays = initial.map(() => 0);
  private readonly turns = initial.map(() => 0);
  private duration = 0;
  private moving = false;
  private opened = false;
  private revision = 0;
  /** Set by cast(), decays over half a second. */
  pulse = 0;
  inspecting = false;
  zoom = 0;
  get equipped(): boolean {
    return this.opened;
  }
  get turning(): boolean {
    return this.moving;
  }
  get pages(): readonly ElementId[] {
    return this.order;
  }
  get selected(): ElementId {
    return this.order[this.index] as ElementId;
  }
  get page(): number {
    return this.index + 1;
  }
  get spread(): number {
    return this.index + Number(this.index >= 3);
  }
  get leaves(): readonly number[] {
    return this.turns;
  }
  get edition(): number {
    return this.revision;
  }
  key(id: ElementId): number {
    return this.keys[initial.indexOf(id)] as number;
  }

  constructor(private readonly storage: LoadoutStorage | null = null) {
    try {
      const data = JSON.parse(storage?.getItem(CODEX_KEY) ?? "null") as {
        order: ElementId[];
        keys: number[];
      } | null;
      if (
        data &&
        Array.isArray(data.order) &&
        data.order.length === initial.length &&
        initial.every((id) => data.order.includes(id)) &&
        Array.isArray(data.keys) &&
        data.keys.length === initial.length &&
        new Set(data.keys).size === initial.length &&
        data.keys.every((n) => Number.isInteger(n) && n >= 1 && n <= 9)
      ) {
        this.order = data.order;
        this.keys = data.keys;
      }
    } catch {
      /* Private storage or a corrupt save: use the original folios. */
    }
  }
  private save(): void {
    this.revision++;
    try {
      this.storage?.setItem(CODEX_KEY, JSON.stringify({ order: this.order, keys: this.keys }));
    } catch {
      /* session only */
    }
  }
  setEquipped(value: boolean): void {
    this.opened = value;
    this.pulse = 0;
    this.inspecting = false;
    this.zoom = 0;
    this.settle();
  }
  private settle(): void {
    this.moving = false;
    for (let i = 0; i < this.turns.length; i++) this.turns[i] = Number(i < this.spread);
  }
  /** Rebinding to an occupied digit swaps bookmarks; reordering never moves a bookmark to a different spell. */
  bind(digit: number): boolean {
    if (!Number.isInteger(digit) || digit < 1 || digit > 9) return false;
    const other = this.keys.indexOf(digit),
      me = initial.indexOf(this.selected);
    if (other === me) return false;
    if (other >= 0) this.keys[other] = this.key(this.selected);
    this.keys[me] = digit;
    this.save();
    return true;
  }
  move(direction: -1 | 1): boolean {
    if (direction !== -1 && direction !== 1) return false;
    const to = this.index + direction;
    if (this.moving || to < 0 || to >= this.order.length) return false;
    const id = this.selected;
    this.order[this.index] = this.order[to] as ElementId;
    this.order[to] = id;
    this.index = to;
    this.settle();
    this.save();
    return true;
  }
  pageFor(digit: number): number {
    return this.order.findIndex((id) => this.key(id) === digit) + 1;
  }
  /** 1-based. Retarget from actual bend angles, even in mid-turn. */
  go(page: number): boolean {
    if (!Number.isInteger(page) || page < 1 || page > this.order.length || page === this.page)
      return false;
    this.index = page - 1;
    this.elapsed = 0;
    this.duration = 0;
    this.pulse = 0;
    let forward = 0,
      backward = 0;
    for (const t of this.turns) {
      if (t === 1) forward++;
      if (t === 0) backward++;
    }
    for (let i = 0; i < this.turns.length; i++) {
      const start = this.turns[i] as number;
      this.from[i] = start;
      // Already airborne leaves must not pause or overtake one another on reversal.
      const count = i < this.spread ? i - forward : this.turns.length - 1 - i - backward;
      const delay = start > 0 && start < 1 ? 0 : 0.048 * Math.max(0, count);
      this.delays[i] = delay;
      if (start !== Number(i < this.spread)) this.duration = Math.max(this.duration, delay + 0.218);
    }
    this.moving = this.duration > 0;
    return true;
  }
  /** Snapshot the selected spell for a host game. Damage and cooldowns belong to the host. */
  cast() {
    if (!this.equipped || this.turning) return null;
    this.pulse = 1;
    return {
      element: this.selected,
      ...INSCRIPTIONS[this.selected],
      power: CODEX_POWER,
      hand: "right" as const,
    };
  }
  /** Returns the number of leaves that crossed the spine this frame (audio). */
  step(dt: number): number {
    if (!Number.isFinite(dt) || dt < 0) throw new RangeError("Expected non-negative seconds");
    this.zoom += (Number(this.inspecting) - this.zoom) * (1 - Math.exp(-13 * dt));
    this.pulse = Math.max(0, this.pulse - dt / 0.52);
    if (!this.moving) return 0;
    let crossed = 0;
    this.elapsed += dt;
    for (let i = 0; i < this.turns.length; i++) {
      const t = clamp((this.elapsed - (this.delays[i] as number)) / 0.218),
        start = this.from[i] as number;
      // A non-negative weighted sum stays monotone even if repeated reversals
      // leave adjacent sheets only one floating-point step apart.
      const eased = t * t * (3 - 2 * t);
      const next = start * (1 - eased) + Number(i < this.spread) * eased;
      if ((this.turns[i] as number) < 0.5 !== next < 0.5) crossed++;
      this.turns[i] = next;
    }
    if (this.elapsed + 1e-12 >= this.duration) this.settle();
    return crossed;
  }
}

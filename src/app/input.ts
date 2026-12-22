import { AGENTS } from '../content/balance';
import type { Pointing } from '../render/field';
import { fullHp } from '../sim/damage';
import { whyNot } from '../sim/orders';
import { graphOf } from '../sim/graph';
import type { AgentId, BattleState, Order } from '../sim/types';

const DRAG_PX = 8;
const SNAP = 55;
const BACK_PX = 26;
/** Dragged agents float above the finger, so the finger doesn't hide them. */
const LIFT_PX = 34;

export interface InputView {
  toField(x: number, y: number): [number, number];
  readonly scale: number;
}
type Pointer = { id: number; x: number; y: number; from: 'dock' | 'field'; agent: AgentId | null; moved: boolean; aim: [number, number] };

/** Turns touches into orders. One finger at a time. */
export class Input {
  pointing: Pointing = null;
  selected: AgentId | null = null;
  private pointer: Pointer | null = null;

  constructor(private readonly state: BattleState, private readonly view: InputView, private readonly send: (order: Order) => void) {}

  get aiming(): boolean {
    return this.pointing?.mode === 'aim';
  }

  /** The agent whose button is being pressed without moving, before it stands anywhere. */
  get held(): AgentId | null {
    const p = this.pointer;
    return p && p.from === 'dock' && !p.moved && !this.state.agents.some((a) => a.id === p.agent) ? p.agent : null;
  }

  /** Forgets the current touch without spending anything. */
  cancel(): void {
    this.pointer = null;
    this.pointing = null;
  }

  /** Returns false if the touch was refused, for example a second finger. */
  down(id: number, x: number, y: number, dial: AgentId | null): boolean {
    if (this.pointer) {
      this.cancel();
      return false;
    }
    const [fx, fy] = this.view.toField(x, y);
    let agent = dial;
    if (!dial) {
      if (this.pointing?.mode === 'aim') {
        Object.assign(this.pointing, { x: fx, y: fy });
        agent = this.pointing.agent;
      } else if (this.pointing) {
        this.pointing.node = this.socketAt(fx, fy);
        agent = this.pointing.agent;
      } else {
        agent = this.agentNear(fx, fy);
      }
    }
    this.pointer = { id, x, y, from: dial ? 'dock' : 'field', agent, moved: false, aim: [fx, fy] };
    return true;
  }

  move(id: number, x: number, y: number): void {
    const p = this.pointer;
    if (!p || p.id !== id || !p.agent) return;
    const [fx, fy] = this.view.toField(x, y);
    const armed = p.from === 'field' && this.pointing;
    if (!p.moved && Math.hypot(x - p.x, y - p.y) < DRAG_PX && !armed) return;
    if (!p.moved) {
      p.moved = true;
      if (!armed) this.beginDrag(p.agent, p.from);
    }
    const now = this.pointing;
    if (!now) return;
    if (now.mode === 'aim') {
      // The target is under the finger. Near the buttons there is nothing to aim at, so the suggestion stays.
      [now.x, now.y] = p.from === 'dock' && fy > this.lowest ? p.aim : [fx, fy];
    } else {
      [now.x, now.y] = [fx, fy - (armed && !p.moved ? 0 : LIFT_PX / this.view.scale)];
      now.node = this.socketAt(now.x, now.y) ?? this.socketAt(fx, fy);
    }
  }

  up(id: number, x: number, y: number, inside: boolean): void {
    const p = this.pointer;
    if (!p || p.id !== id) return;
    this.pointer = null;
    const now = this.pointing;
    if (!inside) {
      this.pointing = null;
      return;
    }
    if (p.from === 'dock' && !p.moved) {
      this.tapDial(p.agent!);
      return;
    }
    if (!now) {
      if (!p.moved) this.selected = p.agent;
      return;
    }
    this.pointing = null;
    if (now.mode === 'aim') {
      const putBack = p.from === 'dock' && Math.hypot(x - p.x, y - p.y) < BACK_PX;
      if (!putBack) this.send({ type: 'ability', agent: now.agent, x: now.x, y: now.y });
    } else if (now.node) {
      this.send({ type: now.mode === 'deploy' ? 'deploy' : 'reroute', agent: now.agent, node: now.node });
      this.selected = now.mode === 'move' ? this.selected : null;
    }
  }

  private beginDrag(agent: AgentId, from: 'dock' | 'field'): void {
    this.pointing = null;
    const deployed = this.state.agents.find((a) => a.id === agent);
    if (from === 'field') {
      if (deployed) this.pointing = { mode: 'move', agent, x: deployed.x, y: deployed.y, node: null };
    } else if (!deployed) {
      this.pointing = this.state.bandwidth >= AGENTS[agent].cost ? { mode: 'deploy', agent, x: 0, y: 0, node: null } : this.refuse({ type: 'deploy', agent, node: this.freeSocket() });
    } else this.arm(agent);
  }

  private tapDial(agent: AgentId): void {
    const same = this.pointing?.agent === agent;
    this.pointing = null;
    if (!this.state.agents.some((a) => a.id === agent)) {
      this.selected = null;
      if (same) return;
      this.pointing = this.state.bandwidth >= AGENTS[agent].cost ? { mode: 'deploy', agent, x: -999, y: -999, node: null } : this.refuse({ type: 'deploy', agent, node: this.freeSocket() });
      return;
    }
    const wasSelected = this.selected === agent;
    this.selected = same && wasSelected ? null : agent;
    if (!same && whyNot(this.state, { type: 'ability', agent, x: 0, y: 0 }) === null) this.arm(agent);
  }

  private arm(agent: AgentId): void {
    const order: Order = { type: 'ability', agent, x: 0, y: 0 };
    if (whyNot(this.state, order)) {
      this.refuse(order);
      return;
    }
    const [x, y] = this.suggest(agent);
    this.pointing = { mode: 'aim', agent, x, y };
    if (this.pointer) this.pointer.aim = [x, y];
  }

  /** A useful first target, so a short drag is enough. */
  private suggest(id: AgentId): [number, number] {
    const me = this.state.agents.find((a) => a.id === id)!;
    if (id === 'hasp') {
      const needy = this.state.agents.find((a) => a.lockedBy) ?? [...this.state.agents].sort((a, b) => a.hp / fullHp(this.state, a) - b.hp / fullHp(this.state, b))[0]!;
      return [needy.x, needy.y];
    }
    const lead = [...this.state.enemies].sort((a, b) => b.y - a.y)[0];
    return lead ? [lead.x, lead.y] : [me.x, me.y - 80];
  }

  private refuse(order: Order): null {
    this.send(order); // the battle answers with the reason
    return null;
  }

  /** Everything worth aiming at is above the Core. */
  private get lowest(): number {
    return Math.max(...this.state.def.network.nodes.map((n) => n.y));
  }
  private sockets() {
    return [...graphOf(this.state.def.network).nodes.values()].filter((n) => n.kind === 'socket' && !this.state.agents.some((a) => a.node === n.id));
  }
  private freeSocket(): string {
    return this.sockets()[0]!.id;
  }
  private socketAt(x: number, y: number): string | null {
    const best = this.sockets().map((n) => ({ id: n.id, d: Math.hypot(n.x - x, n.y - y) })).sort((a, b) => a.d - b.d)[0];
    return best && best.d < SNAP ? best.id : null;
  }
  private agentNear(x: number, y: number): AgentId | null {
    const best = this.state.agents.map((a) => ({ id: a.id, d: Math.hypot(a.x - x, a.y - y) })).sort((a, b) => a.d - b.d)[0];
    return best && best.d < 36 ? best.id : null;
  }
}

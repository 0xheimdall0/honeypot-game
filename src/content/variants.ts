import type { AgentId, VariantId } from '../sim/types';
import { VARIANT } from './balance';
import { AGENT_TEXT } from './text';

/** Another side of an agent: a different look, and one ability changed. Never simply stronger. */
export interface VariantDef {
  agent: AgentId;
  name: string;
  ability: string;
  /** What to do with it, as the hint while aiming. */
  aim: string;
  /** What rank 3 adds, instead of the line of the main agent. */
  better: string;
}
export const VARIANTS: Record<VariantId, VariantDef> = {
  rake: { agent: 'tine', name: 'Rake', ability: 'Rake', aim: 'Hit everything in a wide, short fan.', better: 'Each enemy destroyed by Rake shortens its recharge by 1 second.' },
  spire: { agent: 'tine', name: 'Spire', ability: 'Pierce', aim: `Hit only the toughest on the line, ${VARIANT.spire.damage} times as hard.`, better: 'If Pierce destroys its target, it recharges in half the time.' },
  sluice: { agent: 'lintel', name: 'Sluice', ability: 'Flood', aim: `Slow a cable by ${VARIANT.sluice.slow * 100}% for ${VARIANT.sluice.seconds} seconds.`, better: 'Flood hurts enemies on the cable.' },
  recoil: { agent: 'lintel', name: 'Recoil', ability: 'Throw', aim: 'Throw everything on a cable back to its start.', better: 'Throw hurts whatever it throws.' },
  vigil: { agent: 'vesper', name: 'Vigil', ability: 'Watch', aim: 'Reveal and mark the whole field, half as strong.', better: `Watch lasts ${VARIANT.vigil.more} seconds longer.` },
  needle: { agent: 'vesper', name: 'Needle', ability: 'Pin', aim: `Mark one enemy, ${VARIANT.needle.bonus} times as strong.`, better: 'The mark stays until the enemy is destroyed.' },
  chorus: { agent: 'murmur', name: 'Chorus', ability: 'Round', aim: 'Place an Echo. A second one follows at Murmur.', better: 'Each Echo bursts when it ends, and hurts enemies around it.' },
  static: { agent: 'murmur', name: 'Static', ability: 'Noise', aim: 'Place a shorter Echo that hurts enemies near it.', better: 'The Echo bursts when it ends, and hurts enemies around it.' },
  skeleton: { agent: 'hasp', name: 'Skeleton', ability: 'Release', aim: 'Free every locked agent, and wake those that are down.', better: 'Agents wake with full integrity.' },
  bulwark: { agent: 'hasp', name: 'Bulwark', ability: 'Brace', aim: 'Shield every agent. It frees nobody.', better: 'Brace shields much stronger.' },
};
export const VARIANT_IDS = Object.keys(VARIANTS) as VariantId[];

/** The words for an agent as it is now: its own, or those of the variant it wears. */
export function sideOf(id: AgentId, variant?: VariantId): { name: string; ability: string; aim: string } {
  const { name, ability, aim } = variant ? VARIANTS[variant] : AGENT_TEXT[id];
  return { name, ability, aim };
}

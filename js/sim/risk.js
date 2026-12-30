// Independent of temperament. A seed and citizen number survive a move,
// a map expansion and even the transition from an old save to an epitaph.
// Never use a mutable random stream for a trait the renderer also reads.
import { hash01 } from "./rng.js";

export const RISK_SHARE = .15;
export const RISK_CRIME_WEIGHT = 4;

export function isRiskTaker(world, id) {
  if (!Number.isSafeInteger(id) || id <= 0) return false;
  // hash01 has a signed final xor.
  const roll = hash01(world.seedNum, id, 0x73af);
  return (roll < 0 ? roll + 1 : roll) < RISK_SHARE;
}

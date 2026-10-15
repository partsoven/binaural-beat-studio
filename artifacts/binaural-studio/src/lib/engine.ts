import { Engine, type Layer, type ToneReadout } from '../../../../packages/engine/src/index';

export type { Layer, ToneReadout };
export const engine = new Engine();

let pending: Promise<void> | null = null;
export function initEngine(): Promise<void> {
  if (!pending) {
    pending = engine.init().catch((e) => {
      pending = null;
      throw e;
    });
  }
  return pending;
}
export const errMsg = (e: unknown) => (e instanceof Error ? e.message : String(e));

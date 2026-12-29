export const LOOP_RMS: number;
export function seamlessLoop(left: Float32Array, right: Float32Array, rate: number, fadeSec?: number, targetRms?: number): { left: Float32Array; right: Float32Array };

export class WasmHost {
  constructor(module: WebAssembly.Module);
  x: Record<string, any>;
  bytes: Uint8Array;
  doubles: Float64Array;
  floats: Float32Array;
  string(ptr: number): string;
  text(text: string): void;
  parse(text: string): number[][];
  format(rows: number[][]): string;
  create(text: string, rate: number, normalize: boolean): {ctx: number; buffer: Float32Array};
  createSession(engine: unknown, rate: number): {ctx: number; buffer: Float32Array};
  readouts(ctx: number): {left: number; right: number; beat: number; amplitude: number}[];
}

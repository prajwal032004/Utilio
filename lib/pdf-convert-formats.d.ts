declare module "utif" {
  export interface Directory {
    t256?: number[];
    t257?: number[];
    width: number;
    height: number;
    data?: Uint8Array;
  }
  export function decode(b: ArrayBuffer): Directory[];
  export function decodeImage(b: ArrayBuffer, d: Directory): void;
  export function toRGBA8(d: Directory): Uint8Array;
  export function encodeImage(
    b: ArrayBuffer,
    w: number,
    h: number,
  ): ArrayBuffer;
}

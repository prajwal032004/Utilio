import type { ImageOptions, ImageResult } from '../../lib/image-processing';
export function renderFile(file: File, options: ImageOptions, report?:(progress:number,label:string)=>void): Promise<ImageResult>;
export function signature(bytes: Uint8Array): string;
export const pixelLimit: number;
export function geometry(w: number, h: number, options: ImageOptions): {x:number; y:number; sw:number; sh:number; width:number; height:number};

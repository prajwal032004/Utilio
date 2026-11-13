import { pcm16 } from './wav.mjs';
self.onmessage = ({data}) => {const output=pcm16(data);self.postMessage(output,[output]);};

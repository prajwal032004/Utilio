import { createRequire } from 'node:module'
import fs from 'node:fs/promises'
import { createHash } from 'node:crypto'
const require = createRequire(import.meta.url)
const {onnx} = require('../node_modules/onnxruntime-web/lib/onnxjs/ort-schema/protobuf/onnx.js')
const path = 'public/ai-models/mosaic.onnx'
const input=await fs.readFile(path)
if(createHash('sha256').update(input).digest('hex')!=='fa646dedade881243f8d5a2ceb7de2b93675b21fc24f7482894ac4851a9a0a47')throw Error('Supply the original Model Zoo mosaic-9 ONNX file before adapting the shape.')
const model=onnx.ModelProto.decode(input)
for(const tensor of [model.graph.input[0],model.graph.output[0]]){
  const dims=tensor.type.tensorType.shape.dim
  for (const [i,name] of [[2,'height'],[3,'width']]) { delete dims[i].dimValue; dims[i].dimParam=name }
}
const bytes=onnx.ModelProto.encode(model).finish()
await fs.writeFile(path,bytes)
console.log('Flexible shape model SHA-256:',createHash('sha256').update(bytes).digest('hex'))

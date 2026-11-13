# Image model distribution
UTLIO loads one model on demand in a dedicated single-threaded ONNX Runtime Web worker. No image is transmitted to a model host. The worker verifies SHA-256 before creating each inference session. Shared runtime files and notices live under /ai-runtime/.

| Local file | Weights and source | License | SHA-256 |
|---|---|---|---|
| sr3.onnx | [Sub-pixel CNN, ONNX Model Zoo](https://github.com/onnx/models/tree/c5cae0f1942c8d7727372c7b1f6b485aa39e4421/validated/vision/super_resolution/sub_pixel_cnn_2016) | Apache-2.0, see LICENSE-SR.txt | 85f36ff88cc504a24af5e0602148bc56a8aa09a58eca8c0da2756f3e8186035e |
| mosaic.onnx | [Mosaic fast neural style, ONNX Model Zoo](https://github.com/onnx/models/tree/c5cae0f1942c8d7727372c7b1f6b485aa39e4421/validated/vision/style_transfer/fast_neural_style) | BSD-3-Clause, see LICENSE-MOSAIC.txt | 813b98a09ba3d4e80686c449198039835203caecc1dafedaf86e39aee1e3c1d1 |
| migan.onnx | [MI-GAN v2 pipeline, Picsart AI Research](https://huggingface.co/andraniksargsyan/migan/tree/406830d0fa60666da0071c342ad2fbc8f30c5c64) | MIT, see LICENSE-MIGAN.txt | 6f1f3530a1a2324b19752018ce756088b07973cda8d7d890034ace5c8a48c40b |

The ESPCN upsamples luminance 3× with overlapping 224 px input tiles. Mosaic stylizes images up to 640 px on their longest edge. MI-GAN generates replacement RGB inside the painted mask and composites that region back at source resolution. Its working crop is limited to 1024 px on its longest edge. PNG outputs preserve source alpha.
The distributed Mosaic graph uses symbolic input and output dimensions to preserve aspect ratio. Its convolution weights and inference operators match the original graph. scripts/ai-mosaic-shape.mjs reproduces the adaptation from the upstream file (SHA-256 fa646dedade881243f8d5a2ceb7de2b93675b21fc24f7482894ac4851a9a0a47).
Canvas expansion uses the same MI-GAN model. It initializes the chosen margins by reflecting source pixels, predicts the masked exterior, and blends across a narrow band outside the original frame. The output size is limited to 1.5 MP and 2000 px per edge.

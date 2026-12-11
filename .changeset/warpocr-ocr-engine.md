---
'@sakutto/ocr': minor
---

Replace the ONNX Runtime Web OCR runtime with the zero-dependency [WarpOCR](https://www.npmjs.com/package/warpocr) engine (WebGPU with a single-threaded Rust WASM-SIMD fallback, no COOP/COEP requirement). `onnxruntime-web` is no longer a peer dependency and no external WASM/JS assets need to be served. `WebOcrOptions.assetBase` is deprecated, ignored, and will be removed in the next major release; the never-published source-level `./runtime-assets` export is removed. On a NVIDIA Tesla T4 the standard-tier engine recognizes the 8-case CC0 benchmark about 20x faster at equal or better character accuracy.

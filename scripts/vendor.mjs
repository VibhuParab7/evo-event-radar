// Copies the map's worker file next to the app's own files, because browsers only start workers from the same site. Runs before dev and build.
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
const from = new URL("../node_modules/maplibre-gl/", import.meta.url), to = new URL("../public/vendor/", import.meta.url); mkdirSync(to, { recursive: true });
copyFileSync(new URL("dist/maplibre-gl-worker.mjs", from), new URL("map-worker.mjs", to));
writeFileSync(new URL("map-licence.txt", to), readFileSync(new URL("LICENSE.txt", from), "utf8"));
// PDF tickets are turned into pictures on your device.
copyFileSync(new URL("../node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url), new URL("pdf-worker.mjs", to)); writeFileSync(new URL("pdf-licence.txt", to), readFileSync(new URL("../node_modules/pdfjs-dist/LICENSE", import.meta.url), "utf8"));
// The reader for screenshots works on your device, so its files are served by EVO itself: three builds for different phones, and the English data.
const ocr = new URL("../public/vendor/ocr/", import.meta.url), T = new URL("../node_modules/", import.meta.url); mkdirSync(ocr, { recursive: true });
copyFileSync(new URL("tesseract.js/dist/worker.min.js", T), new URL("worker.min.js", ocr));
for (const n of ["tesseract-core-lstm", "tesseract-core-simd-lstm", "tesseract-core-relaxedsimd-lstm"]) copyFileSync(new URL(`tesseract.js-core/${n}.wasm.js`, T), new URL(`${n}.wasm.js`, ocr));
copyFileSync(new URL("@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz", T), new URL("eng.traineddata.gz", ocr));
writeFileSync(new URL("licence.txt", ocr), `Tesseract.js, Tesseract core and the English data are used under the Apache License 2.0.\n\n${readFileSync(new URL("tesseract.js-core/LICENSE", T), "utf8")}`);

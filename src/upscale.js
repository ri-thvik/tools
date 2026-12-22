import { load, canvas } from "./common.js";
export async function upscale(img, g, k, status) {
  status("Loading local ESRGAN Slim model…");
  const tf = await load("tf");
  await tf.ready();
  const model = await tf.loadLayersModel("/modules/x" + k + "/model.json");
  const tile = 96,
    pad = 10,
    total = Math.ceil(img.width / tile) * Math.ceil(img.height / tile);
  let n = 0;
  try {
    for (let y = 0; y < img.height; y += tile)
      for (let x = 0; x < img.width; x += tile) {
        const sx = Math.max(0, x - pad),
          sy = Math.max(0, y - pad),
          w = Math.min(img.width, x + tile + pad) - sx,
          h = Math.min(img.height, y + tile + pad) - sy,
          c = canvas(w, h);
        c.getContext("2d").drawImage(img, -sx, -sy);
        const result = tf.tidy(() =>
          model
            .predict(tf.browser.fromPixels(c).toFloat().expandDims())
            .squeeze([0])
            .clipByValue(0, 255)
            .round()
            .toInt(),
        );
        try {
          const out = canvas(w * k, h * k);
          await tf.browser.toPixels(result, out);
          const tw = Math.min(tile, img.width - x) * k,
            th = Math.min(tile, img.height - y) * k;
          g.drawImage(
            out,
            (x - sx) * k,
            (y - sy) * k,
            tw,
            th,
            x * k,
            y * k,
            tw,
            th,
          );
        } finally {
          result.dispose();
        }
        status(`ESRGAN · ${++n}/${total} tiles`);
        await tf.nextFrame();
      }
  } finally {
    model.dispose();
  }
}

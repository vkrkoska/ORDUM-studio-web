// shared by .eleventy.js (the "img" shortcode) and src/_data/ogImages.js
module.exports = {
  // 5 widths x 2 formats per source image; widths larger than the original are skipped
  widths: [480, 800, 1200, 1800, 2200],
  formats: ["webp", "jpeg"],
  outputDir: "_site/img/",
  urlPath: "/img/",
  sharpWebpOptions: { quality: 78 },
  sharpJpegOptions: { quality: 80 },
};

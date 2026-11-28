// 1200px jpeg per project hero image, for Open Graph previews / JSON-LD.
// Uses the same options as the "img" shortcode, so the files are identical and shared.
const fs = require("fs");
const path = require("path");
const yaml = require("js-yaml");
const IMG_OPTIONS = require("../../image-options.js");

module.exports = async function () {
  const { default: Image } = await import("@11ty/eleventy-img");
  const dir = path.join(__dirname, "projects");
  const map = {};
  for (const f of fs.readdirSync(dir).filter((f) => f.endsWith(".yml"))) {
    const project = yaml.load(fs.readFileSync(path.join(dir, f), "utf8"));
    const src = project.hero && project.hero.image;
    if (!src || map[src]) continue;
    const metadata = await Image(path.join(__dirname, "..", src), IMG_OPTIONS);
    const list = metadata.jpeg;
    map[src] = (list.find((e) => e.width === 1200) || list[list.length - 1]).url;
  }
  return map;
};

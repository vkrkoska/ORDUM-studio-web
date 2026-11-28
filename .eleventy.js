const fs = require("fs");
const path = require("path");
const yaml = require("js-yaml");

function loadProjects() {
  const dir = path.join(__dirname, "src/_data/projects");
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".yml"))
    .map((f) => yaml.load(fs.readFileSync(path.join(dir, f), "utf8")));
}

const IMG_OPTIONS = require("./image-options.js");

module.exports = async function (eleventyConfig) {
  // eleventy-img is ESM-only, so it is loaded with a dynamic import
  const { default: Image } = await import("@11ty/eleventy-img");
  const srcFile = (src) => path.join(__dirname, "src", src);

  eleventyConfig.addDataExtension("yml", (contents) => yaml.load(contents));

  eleventyConfig.addPassthroughCopy({ "src/styles.css": "styles.css" });
  eleventyConfig.addPassthroughCopy({ "src/script.js": "script.js" });
  // originals are NOT published — every image is resized/re-encoded by the "img" shortcode below
  eleventyConfig.addPassthroughCopy({ "src/images/og-default.jpg": "images/og-default.jpg" });
  eleventyConfig.addPassthroughCopy({ "src/fonts": "fonts" });
  // PDFs uploaded through the CMS (e.g. the CV) go into src/images and are published as-is
  eleventyConfig.addPassthroughCopy({ "src/images/*.pdf": "images" });
  eleventyConfig.addPassthroughCopy({ "src/robots.txt": "robots.txt" });
  eleventyConfig.addPassthroughCopy({ "src/favicon.svg": "favicon.svg" });
  eleventyConfig.addPassthroughCopy({ "admin": "admin" });
  eleventyConfig.addPassthroughCopy({ "src/prace.html": "prace.html" });
  eleventyConfig.ignores.add("src/prace.html");

  // canonical / hreflang / sitemap URLs use the clean form Netlify's Pretty URLs serves
  // (/atelier, /en/, ...) on the production host
  const SITE_URL = "https://www.ordum.sk";
  eleventyConfig.addFilter("cleanUrl", (u) =>
    (u || "/").replace(/(^|\/)index\.html$/, "$1").replace(/\.html$/, "") || "/"
  );
  eleventyConfig.addFilter("absUrl", (u) => SITE_URL + u);

  // <picture> with webp + jpeg at several widths, intrinsic width/height (no layout shift),
  // lazy loading by default (pass eager=true for the first image on a page)
  eleventyConfig.addAsyncShortcode("img", async (src, alt, sizes, eager) => {
    const metadata = await Image(srcFile(src), IMG_OPTIONS);
    return Image.generateHTML(metadata, {
      alt: alt || "",
      sizes: sizes || "100vw",
      loading: eager ? "eager" : "lazy",
      decoding: "async",
      ...(eager ? { fetchpriority: "high" } : {}),
    });
  });

  // URL of the large version used by the lightbox (webp, up to 2200px wide)
  eleventyConfig.addAsyncShortcode("imgUrl", async (src) => {
    const metadata = await Image(srcFile(src), IMG_OPTIONS);
    const list = metadata.webp;
    return list[list.length - 1].url;
  });

  eleventyConfig.addCollection("projects", () =>
    loadProjects().sort((a, b) => a.order - b.order)
  );

  eleventyConfig.addCollection("projectPages", () => {
    // prev/next navigation follows the fixed project number sequence (0001→0002→…→circular),
    // independent of the curated gallery display `order`
    const byNumber = loadProjects().sort((a, b) => a.number.localeCompare(b.number));
    const pages = [];
    for (const locale of ["sk", "en"]) {
      byNumber.forEach((project, i) => {
        pages.push({
          locale,
          project,
          prev: byNumber[(i - 1 + byNumber.length) % byNumber.length],
          next: byNumber[(i + 1) % byNumber.length],
        });
      });
    }
    return pages;
  });

  return {
    dir: {
      input: "src",
      output: "_site",
      includes: "_includes",
      data: "_data",
    },
    htmlTemplateEngine: "njk",
    markdownTemplateEngine: "njk",
  };
};

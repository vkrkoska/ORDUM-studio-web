const i18n = require("./i18n.js");

function navFor(lang) {
  return lang === "en"
    ? {
        home: "/en/index.html",
        sluzby: "/en/index.html#sluzby",
        thanks: "/en/thanks.html",
        atelier: "/en/atelier.html",
        kontakt: "/en/kontakt.html",
        founder: "/en/viktor-krkoska.html",
        privacy: "/en/privacy.html",
      }
    : {
        home: "/index.html",
        sluzby: "/index.html#sluzby",
        thanks: "/dakujeme.html",
        atelier: "/atelier.html",
        kontakt: "/kontakt.html",
        founder: "/viktor-krkoska.html",
        privacy: "/ochrana-udajov.html",
      };
}

module.exports = {
  t: (data) => i18n[data.lang || "sk"],
  nav: (data) => navFor(data.lang || "sk"),
};

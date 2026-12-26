// Preserve the animated paths, media query and accessible title in the source SVG.
module.exports = {
  js2svg: { pretty: true, indent: 2, eol: "lf", finalNewline: true },
  plugins: ["removeComments", "removeMetadata", "removeEditorsNSData", "removeUnusedNS"],
};

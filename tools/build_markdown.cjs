// Transpile the upstream browser distribution. Keep its UMD metadata shim
// local so that the application and CodeMirror never see a partial Symbol API.
const fs = require("node:fs");
const path = require("node:path");
const babel = require(path.resolve("babel.cjs"));
const source = fs.readFileSync("upstream.js", "utf8");
const result = babel.transform(source, {
    sourceType: "script",
    presets: [["env", {targets: {ie: "9"}, loose: true, modules: false}]],
    comments: false,
    compact: true,
    minified: true
});
fs.writeFileSync("markdown_it.min.js",
    '/*! markdown-it 14.4.1 | MIT | ES5 build */\n(function(Symbol){\n' +
    result.code + '\n}).call(this, typeof Symbol === "undefined" ? {toStringTag:"@@toStringTag"} : Symbol);\n');

import { execFileSync } from "node:child_process";
import { readFileSync, realpathSync } from "node:fs";
import resolve from "@rollup/plugin-node-resolve";
import { stripTypes } from "single-file-core/strip-types.js";

const BUILD_INFO_PATH = realpathSync("src/core/common/build-info.js");

// single-file-core is TypeScript limited to erasable syntax, whose types its stripTypes removes
// with the blanks they would leave; the code moves, so warnings point into the stripped code
const stripCoreTypes = {
	name: "strip-types",
	transform(code, id) {
		if (id.endsWith(".ts")) {
			return { code: stripTypes(code), map: { mappings: "" } };
		}
	}
};

// what src/core/common/build-info.js exports is written here, since a commit cannot name itself
const buildInfo = {
	name: "build-info",
	load(id) {
		if (id == BUILD_INFO_PATH) {
			const info = {
				EXTENSION_VERSION: JSON.parse(readFileSync("manifest.json", "utf8")).version,
				EXTENSION_COMMIT: getCommit("."),
				CORE_COMMIT: getCommit(realpathSync("node_modules/single-file-core"))
			};
			return Object.keys(info).map(name => "export const " + name + " = " + JSON.stringify(info[name]) + ";").join("\n");
		}
	}
};

// [entry point, bundle in lib/, format, global defined by the bundle]
const BUNDLES = [
	["single-file-core/single-file.ts", "single-file.js", "umd", "singlefile"],
	["single-file-core/single-file-frames.ts", "single-file-frames.js", "umd", "singlefile"],
	["single-file-core/single-file-bootstrap.ts", "single-file-bootstrap.js", "umd", "singlefileBootstrap"],
	["single-file-core/single-file-hooks-frames.ts", "single-file-hooks-frames.js", "iife"],
	["single-file-core/single-file-infobar.ts", "single-file-infobar.js", "iife"],
	["single-file-core/vendor/zip/z-worker.js", "single-file-z-worker.js", "es"],
	["single-file-core/vendor/zip/zip.js", "single-file-zip.js", "es"],
	["single-file-core/vendor/zip/zip.min.js", "single-file-zip.min.js", "es"],
	["single-file-core/single-file-archive.ts", "single-file-archive.js", "es"],
	["src/core/content/content-bootstrap.js", "single-file-extension-bootstrap.js", "iife"],
	["src/core/content/content-frames.js", "single-file-extension-frames.js", "iife"],
	["src/index.js", "single-file-extension-core.js", "iife", "extension"],
	["src/core/content/content.js", "single-file-extension.js", "iife"],
	["src/ui/content/content-ui-editor-web.js", "single-file-extension-editor.js", "iife"],
	["single-file-core/single-file-editor-helper.ts", "single-file-extension-editor-helper.js", "umd", "singlefile"],
	["single-file-core/single-file-notes.ts", "single-file-notes.js", "iife"],
	["src/lib/single-file/browser-polyfill/chrome-browser-polyfill.js", "chrome-browser-polyfill.js", "iife"],
	["src/core/bg/index.js", "single-file-extension-background.js", "iife"],
	["src/core/bg/offscreen-document.js", "single-file-extension-offscreen-document.js", "iife"],
	["src/lib/single-file/background.js", "single-file-background.js", "iife"]
];

export default BUNDLES.map(([input, file, format, name]) => ({
	input,
	output: { file: "lib/" + file, format, name },
	context: "this",
	plugins: [resolve(), buildInfo, stripCoreTypes]
}));

// the empty string when the directory is not the top of a git checkout, e.g. in the source archive
// of the extension, even unpacked inside another repository
function getCommit(directory) {
	const git = (...args) => execFileSync("git", args, { cwd: directory, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
	let commit = "";
	try {
		if (realpathSync(git("rev-parse", "--show-toplevel")) == realpathSync(directory)) {
			commit = git("rev-parse", "HEAD");
			// fails when a tracked file differs from the commit
			git("diff", "--quiet", "HEAD", "--");
		}
		// eslint-disable-next-line no-unused-vars
	} catch (error) {
		commit += commit && "-dirty";
	}
	return commit;
}

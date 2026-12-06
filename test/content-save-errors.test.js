// What a save in src/core/content/content.js does when collecting the frames or loading the
// deferred content fails: processPage waits for both inside promises that a cancel can also
// settle, and the failure has to come out of them so that savePage reports it and the save ends.
// The frame tree rejects when its walk over the frames throws, on an XML page that has a CSS
// stylesheet for instance. node:test fails the file when a rejection is left unhandled, so the
// cases also check that the chains which only update the progress display handle theirs.
//
// The page is a proxy that answers every DOM call with itself: the save path reaches the UI and the
// page only to draw progress, which this does not look at.
/* global setInterval, setTimeout, clearTimeout */

import test from "node:test";
import assert from "node:assert/strict";

const SETTLE_TIMEOUT = 2000;
const WALK_ERROR = "Cannot read properties of undefined (reading 'requestedFrameId')";

const page = new Proxy(function () { }, {
	get: (target, property) => property == "then" ? undefined : property == Symbol.toPrimitive ? () => "" : page,
	apply: () => page,
	construct: () => page
});
const sentMessages = [];
let onMessage, collectFrames, loadDeferredContent, processedOptions;

// a save that never ends keeps its ping interval, which would keep the process alive past the tests
const nativeSetInterval = setInterval;
Object.assign(globalThis, {
	setInterval: (...args) => nativeSetInterval(...args).unref(),
	browser: {
		i18n: { getMessage: () => "" },
		runtime: {
			onMessage: { addListener: listener => onMessage = listener },
			sendMessage: async message => { sentMessages.push(message); return {}; },
			getManifest: () => ({ version: "" })
		}
	},
	window: globalThis,
	location: { href: "https://example.com/" },
	document: page,
	getComputedStyle: () => [],
	addEventListener: () => { },
	frames: [],
	singlefile: {
		init: () => { },
		helper: page,
		// the processor records what it was given and stops there, as a cancelled capture does
		SingleFile: class {
			constructor(options) {
				this.options = options;
			}
			async run() {
				processedOptions = this.options;
				this.cancelled = true;
			}
			cancel() { }
		},
		processors: {
			frameTree: { getAsync: () => collectFrames() },
			lazy: { process: () => loadDeferredContent(), resetZoomLevel: () => { } }
		}
	}
});
await import("../src/core/content/content.js");

/**
 * @param {object} options the options of the save, on top of those that keep the UI quiet
 * @returns {Promise<string>} "settled" if the save ended within SETTLE_TIMEOUT, else "pending"
 */
async function save(options) {
	sentMessages.length = 0;
	let timeoutId;
	const outcome = await Promise.race([
		onMessage({ method: "content.save", options: { silent: true, loadDeferredContentMaxIdleTime: 0, ...options } }).then(() => "settled", () => "settled"),
		new Promise(resolve => timeoutId = setTimeout(() => resolve("pending"), SETTLE_TIMEOUT))
	]);
	clearTimeout(timeoutId);
	return outcome;
}

/**
 * @returns {string[]} the errors the save reported to the background
 */
function errorMessages() {
	return sentMessages.filter(message => message.method == "ui.processError").map(message => message.error);
}

const FAILED_WALK_CASES = [
	["while the deferred content is still loading, the default", { loadDeferredContent: true }, () => new Promise(() => { })],
	["after the deferred content has loaded", { loadDeferredContent: true, loadDeferredContentBeforeFrames: true }, () => Promise.resolve()],
	["with no deferred content to load", { loadDeferredContent: false }, () => Promise.resolve()]
];

for (const [when, options, load] of FAILED_WALK_CASES) {
	test(`a failed frame walk ends the save with its error, ${when}`, async () => {
		collectFrames = () => Promise.reject(new TypeError(WALK_ERROR));
		loadDeferredContent = load;
		assert.equal(await save(options), "settled");
		assert.deepEqual(errorMessages(), [WALK_ERROR]);
	});
}

test("a failed deferred content load ends the save with its error", async () => {
	collectFrames = () => Promise.resolve([]);
	loadDeferredContent = () => Promise.reject(new Error("deferred content failed"));
	assert.equal(await save({ loadDeferredContent: true }), "settled");
	assert.deepEqual(errorMessages(), ["deferred content failed"]);
});

test("a save where nothing fails hands the frames to the processor and reports no error", async () => {
	const frames = [{ windowId: "0.0" }];
	collectFrames = () => Promise.resolve(frames);
	loadDeferredContent = () => Promise.resolve();
	processedOptions = null;
	await save({ loadDeferredContent: true });
	assert.equal(processedOptions && processedOptions.frames, frames);
	assert.deepEqual(errorMessages(), []);
});

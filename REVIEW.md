# Review checklist

Each item below starts with a trigger that can be read from a diff. When reviewing a change, check
only the items whose trigger matches. An item says what to check and why it exists. "CI" marks the
checks a workflow already enforces, the others rely on the reviewer.

## Build output

- **A file under `lib/` is committed.** `lib/` is not tracked: `./build.sh` bundles it, unminified,
  from `src/` and from single-file-core, which `package.json` links from `../single-file-core`.

## Both extensions

- **Any change that is not specific to Manifest V3.** The same change goes into
  the Manifest V2 extension (`gildas-lormeau/SingleFile`). Most of `src/` is shared between the two repositories and they
  are released together under one version number.

## Browser APIs

- **A new `browser.<api>.<member>` call.** The member needs an entry in
  `src/lib/single-file/browser-polyfill/chrome-browser-polyfill.js`, in both extension repositories.
  `browser` is a hand-written whitelist over `chrome.*`, a missing member is `undefined` at runtime.
  In this repository the polyfill is always active: a missing entry in background code stops the
  service worker at startup with no error, and the extension never loads.

## Labels and options

- **A key is added to `_locales/en/messages.json`.** The same key, with the English text, goes into
  the 17 other locales, next to the same neighbour key, in both repositories. The translators work
  from these placeholders, a key present only in `en` is invisible to them.
- **A new option.** It needs its default in `src/core/bg/config.js`, its entry in the list of
  `src/core/bg/external-messages.js`, its control in `src/ui/pages/options.html` and
  `src/ui/bg/ui-options.js`, its label in the locales and its paragraph in `src/ui/pages/help.html`.
- **A new menu action.** It needs its definition in `src/ui/common/menu-layout.js`, its handler in
  `src/ui/bg/ui-menus.js`, and its label in the locales. An action that makes no sense in the editor
  page goes into `EDITOR_HIDDEN_ACTIONS`. Adding it to `getDefaultLayout` changes the menus of every
  user, leaving it out makes it available through the menu editor only.

## Secrets

- **Any occurrence of a Woleet API key.** The key is injected at packaging time from an untracked
  file and must never reach the repository. CI ("Check the Woleet API key stays out of the
  repository").

## Code style

- **Any code change.** Tabs, double quotes, semicolons, `pnpm exec eslint .` clean. CI ("Run linter").
- **A comment is added in `src/`.** The code is written without comments, the names carry the
  meaning. The exceptions are `// ignored` in an empty `catch` and the eslint directives.

## Tests

- **A change in the annotation editor or in the saved-page scripts.** Run `pnpm test` (the editor
  end-to-end suite, it needs the pinned Chrome installed by `pnpm run install-test-browser`). CI runs
  the unit tests only (`pnpm run test:unit`).

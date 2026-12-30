This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint and typecheck before declaring any task done.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md

## Overthink — Project instructions

The canonical project documentation is located in `docs/`.

- Follow the current approved version scope; older specifications are historical where superseded.
- Read `docs/03_DEV_STATE.md` before making changes.
- Use pnpm for dependency management.
- Use TypeScript and React Native StyleSheet.
- Write documentation in Brazilian Portuguese.
- Write commit messages in English.
- Validate all sensitive operations on the server.
- Never expose protected content, PIN hashes or administrative credentials.
- Never bypass PIN validation for convenience.
- Never mark a development phase as completed without validation.
- Do not introduce features outside the approved scope.

## Overthink — Version 1.1

- Follow the approved 1.1 specification in docs/04_VERSION_1_1.md.
- The 1.1 specification supersedes conflicting 1.0 requirements.
- Preserve the 1.0 release and its Git tag.
- The 1.1 development branch was release/1.1; preserve it as historical.
- Never delete existing production data during migrations.
- Prioritize usability without abandoning server-side security.
- Update docs/03_DEV_STATE.md after each validated phase.

## Overthink — Version 1.2 (Connect)

- Follow docs/07_CONNECT_1_2.md and its linked design, architecture, security, roadmap, and acceptance documents; they supersede the 1.1 specification only for explicitly approved Connect behavior. Preserve all other 1.1.1 behavior.
- Use release/1.2 for development, after confirming the 1.1.1 baseline. Do not alter the stable main or previous tags during development.
- The initial documentation is a planning baseline, not an implementation or a compliance certification. Mark proposed technical decisions as such; resolve them at the relevant phase gate.
- Do not modify production, repeat the 1.1 cutover, or apply migrations without separate explicit approval. Keep Connect disabled for real users until the security/privacy/regulatory gates pass.
- Use only synthetic fixtures in DEV. Never place patient content, PINs, credentials or identifying verification documents in Git, logs, chat, notifications or analytics.
- Enforce patient/professional scopes and revocation on the server for every operation. An active link by itself does not authorize any content. Preserve the custom PIN keypad and separate profile sessions.
- Update docs/03_DEV_STATE.md with real evidence after each validated phase; never mark a planned test as passed.

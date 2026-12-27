<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Commands

```bash
npm run dev        # the real app, needs .env.local
npm run dev:mock   # fake voice APIs, costs nothing (password in .env.mock, needs ffmpeg)
npm run lint && npm run typecheck && npm run test && npm run build
```

Install packages with pnpm (`pnpm add`), which owns the lockfile.

## Project rules

- **Layering is `component -> _actions -> service`.** Only `services/providers/` talks to voice APIs. An API key never reaches the browser: components get a `PublicConnection`.
- **A provider is one catalog entry plus one `SpeechProvider`.** No `if (provider === ...)` anywhere else; ask the catalog (`canDo(connection, task)`, `getModels`, `consentSentence`, `isCustom`). `providers.test.ts` checks that the catalog's `tasks` match what the client can do.
- **Free models on the user's computer** are a list in `src/lib/local/models.ts`, rated for a computer by `fit.ts`. They run inside VoiceStudio, a program of its own: speech goes through the provider `voicestudio` like any other, and only `localStudio.services.ts` downloads or chooses models there. `connectStudio` there gives the VoiceStudio next to this app only to who may use it (`canUseStudio`), and everyone else the computer they linked. A download only ever starts from the user's click, and only that click may agree to a model's terms: VoiceStudio does not let a model speak before, `RunningStudio.terms` has the ones that are still open, and the fingerprint of what was on the screen goes back with the click.
- **A linked computer** (`helper/`, C# 5 for .NET Framework 4.8, built with `npm run build:helper`) always asks and is never called: `linkedComputer.services.ts` has the link, the token and waking it, `helper.services.ts` hands out work, `computerCalls` a single question, `computerSpeech` the queue of texts and new voices, `computerSteps` what one of those asks VoiceStudio step by step, `computerLists` the voices and models it had last time, `computerStudio` the computer as a `Connection` and a `Workspace`. `getSpeaker(user, id)` finds an API or the linked computer, `listSpeakers` lists both. `connectComputer(user)` is a `voicestudio` connection with a `relay`, which `callUrl` uses in place of the network. An idle computer only asks `api/helper/wake`, which Vercel's cache answers: it must never reach the database, and `forgetWake` empties that cache when there is work. The helper has its own list of VoiceStudio paths that it accepts. After changing it, raise the version in `helper/App.cs` and `lib/computer/helperVersion.ts` and commit the new exe.
- **Saving goes through `storage`** (`services/storage/`): files in `DATA_DIR` on a computer, Postgres and Vercel Blob on Vercel (`IS_CLOUD` in `lib/limits.ts`). Nothing else touches the disk, except ffmpeg's temp folder. A new `storage` method needs both versions. The callback of `changeJson` may run twice, so it only computes.
- **Every saved file belongs to a user.** A service that reads or writes one takes the `User` first and builds the key with `userKey(user, ...)`. The user comes from the session (`runAction`, `requireUser`, `getUser`), never from the request's input. `users.test.ts` checks that users cannot reach each other's data.
- **Vercel's limits.** A request body may be 4.5 MB, so a form with files is sent with `sendForm` and read with `runFormAction`. A request may take 5 minutes, so long work stops earlier by itself (`speakPieces`, `TIMEOUT_MS`). Blob stops for 30 days when its free part is used up, so call `assertRoom(user)` before paid work whose result is saved.
- **Every action, page and route handler checks the login itself** (`runAction`, `runFormAction`, `requireUser`, `getUser`; `requireOwner` and `runOwnerAction` for managing users). `proxy.ts` is not enough: a Server Action can be posted to any path.
- **Actions never throw.** They go through `runAction` and resolve to an `ActionResult`. Errors stay on screen in a `Message`, not only in a toast.
- **Every text on the screen exists in English and Bangla.** `src/lib/i18n/bn.ts` is the dictionary, keyed by the English. Client components use `const t = useT()`, Server Components `<T text="..." />`, and a page's tab name is `generateMetadata = pageTitle("...")`. Bangla is written in Bangla letters, never in English ones, and digits stay 0-9.
- **The server sends texts as data, the screen translates them.** `ActionResult.message` and `ProviderError` take an `AppText`: a key, or `{ key, values }` when it has a `{slot}`. A zod message is a key too (`"..." satisfies TextKey`); `firstProblem` fills in `{minimum}`, `{maximum}` and `params`.
- **Requests to provider URLs go through `callUrl`**, which keeps users other than the owner away from localhost and private networks (`publicNetwork.ts`). Never `fetch` a URL that came from a user or a provider directly.
- **Never retry a paid request automatically** (speech, clone, voice change, sound). It may already have been charged. The exceptions are a 429 in `speakPieces`, and a 429 or 5xx while translating the lines of a dub (`translateWhenFree`), because a refused request is not.
- **Finished pieces of a long text or a dub are saved even when a later piece fails**, because they are paid for.
- **`services/ffmpeg.services.ts` is the only place that runs ffmpeg.** Its arguments are fixed names in a temp folder, never a user's file name, and files are opened with `openAsMedia`.
- **Never log action arguments or keys.** `logging.serverFunctions` in `next.config.ts` stays `false`.
- The owner's files are at the top of the storage and everyone else's in `users/<id>`. The whole app shares `users.json`, `settings.json`, `tries.json` and, on Vercel, `usage.json`. A user has `computer.json` with `computer-lists.json` and `speech-queue.json` for a linked computer, `connections.json` (keys encrypted), `voices.json` (the voices they saved, with their own names) and `generations/<id>.mp3` plus `<id>.json` (and `<id>.mp4` for a dubbed video). A new field in either JSON needs a default, so old files still load. Validate an id as a UUID before it becomes a key.
- Env comes from `getEnv()` in `src/env.ts`, zod from `@/lib/zod`, logging from `@/lib/logger` (the last two are lint-enforced).
- `src/components/ui/` is generated by shadcn. Colours are tokens in `globals.css`, no hex in components.

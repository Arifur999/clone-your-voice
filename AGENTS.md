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
- **Free models on the user's computer** are a list in `src/lib/local/models.ts`, rated for a computer by `fit.ts`. They run inside VoiceStudio, a program of its own: speech goes through the provider `voicestudio` like any other, and only `localStudio.services.ts` downloads or chooses models there. `connectStudio` there gives the VoiceStudio next to this app only to who may use it (`canUseStudio`), and everyone else the computer they linked. `LOCAL_MODELS` names every voice model that VoiceStudio has, also those that are set up by hand or are not for Windows; everything else that it can download is only listed (`RunningStudio.others`). A voice of such a model has the id `<model>/<voice>` (`modelVoices.ts`), and forms only offer voices that the chosen model knows. A download only ever starts from the user's click, and only that click may agree to a model's terms: VoiceStudio does not let a model speak before, `RunningStudio.terms` has the ones that are still open, and the fingerprint of what was on the screen goes back with the click.
- **The Windows app** (`helper/`, C# 5 for .NET Framework 4.8, built with `npm run build:helper`; the code calls it the helper) shows this website in a window (`PanelWindow.cs`) and does the work for a linked computer (`Worker.cs`). The page and the app talk through `lib/desktop/bridge.ts`: only what needs the computer itself, such as choosing a folder. `useDesktop()` is null in a browser. Whatever the page may ask for has to be harmless when any page of the site asks for it.
- **The welcome page** (`app/welcome`, `modules/Welcome`) is for strangers: `proxy.ts` sends them there from `/`, but not in the window of the Windows app. Its recordings and the learning video are in `public/learn`, in both languages; their loudness, words and chapters are in `lib/welcomeMedia.json`. The video shows real screens, so make it again when a step of the setup changes. The page must only promise what the app does.
- **A linked computer** always asks and is never called: `linkedComputer.services.ts` has the link, the token and waking it, `helper.services.ts` hands out work, `computerCalls` a single question, `computerQueue` the queue of jobs and their files, `computerWork` doing them, `computerSpeech` jobs that speak or clone, `computerReadings` those that write down a recording (as text, or as the lines of a dub), `computerDubs` those that speak a dub, `computerSteps` what a job asks VoiceStudio step by step, `computerLists` the voices and models it had last time, `computerStudio` the computer as a `Connection` and a `Workspace`. `getSpeaker(user, id)` finds an API or the linked computer, `listSpeakers` and `listWorkers` list both. A finished job is saved only once: `savingAt` is set before that, because the computer goes on asking. When saving was cut off or the storage was away, `api/computer` has it tried once more (`saveAgain`). What went wrong with one step never costs the finished ones: end a job with `stopJob`. `connectComputer(user)` is a `voicestudio` connection with a `relay`, which `callUrl` uses in place of the network. An idle computer only asks `api/helper/wake`, which Vercel's cache answers: it must never reach the database, and `forgetWake` empties that cache when there is work. The helper has its own list of VoiceStudio paths that it accepts, and answers `/shared/...` itself: sound and video in the folders that somebody chose at that computer, to read only (`SharedFiles.cs`, `sharedFiles.services.ts`). After changing it, raise the version in `helper/App.cs`, build, and commit the new exe together with `lib/computer/helperFile.json`, which the build writes (version, SHA-256, signature). `helper/SIGNING.md` is about signing it.
- **Saving goes through `storage`** (`services/storage/`): files in `DATA_DIR` on a computer, Postgres and Vercel Blob on Vercel (`IS_CLOUD` in `lib/limits.ts`). Nothing else touches the disk, except ffmpeg's temp folder. A new `storage` method needs both versions. The callback of `changeJson` may run twice, so it only computes. `readEntry` reads one entry of a list, for `users.json`, which is needed for every request.
- **Every saved file belongs to a user.** A service that reads or writes one takes the `User` first and builds the key with `userKey(user, ...)`. The user comes from the session (`runAction`, `requireUser`, `getUser`), never from the request's input. `users.test.ts` checks that users cannot reach each other's data.
- **Vercel's limits.** A request body may be 4.5 MB, so a form with files is sent with `sendForm` and read with `runFormAction`. A request may take 5 minutes, so long work stops earlier by itself (`speakPieces`, `TIMEOUT_MS`). Blob stops for 30 days when its free part is used up, so call `assertRoom(user)` before paid work whose result is saved.
- **Every action, page and route handler checks the login itself** (`runAction`, `runFormAction`, `requireUser`, `getUser`; `requireOwner` and `runOwnerAction` for managing users). `proxy.ts` is not enough: a Server Action can be posted to any path.
- **Everybody agrees to the terms once** (`lib/terms.ts`). Until then a user has `mustAgree`, `proxy.ts` sends them from every page to `/agree` and refuses `/api/`, and `runAction` refuses. Never let something new work without it.
- **Actions never throw.** They go through `runAction` and resolve to an `ActionResult`. Errors stay on screen in a `Message`, not only in a toast. A form runs its action with `useAction` and gives it what is filled in, so an old error goes away when the form changes. It is not a transition, because a transition that waits for a long job also holds back every other page. Single buttons use `useQuickAction`, which waits until the list has changed.
- **What was heard and corrected is not lost without a word.** The texts and dub lines of a linked computer have a place on the server, so changes are saved by themselves (`useAutosave`). Those from an API are only on the page, so the browser asks before it is closed (`useAskBeforeLeaving`).
- **Every text on the screen exists in English and Bangla.** `src/lib/i18n/bn.ts` is the dictionary, keyed by the English. Client components use `const t = useT()`, Server Components `<T text="..." />`, and a page's tab name is `generateMetadata = pageTitle("...")`. Bangla is written in Bangla letters, never in English ones, and digits stay 0-9.
- **The server sends texts as data, the screen translates them.** `ActionResult.message` and `ProviderError` take an `AppText`: a key, or `{ key, values }` when it has a `{slot}`. A zod message is a key too (`"..." satisfies TextKey`); `firstProblem` fills in `{minimum}`, `{maximum}` and `params`.
- **Requests to provider URLs go through `callUrl`**, which keeps users other than the owner away from localhost and private networks (`publicNetwork.ts`). Never `fetch` a URL that came from a user or a provider directly.
- **Never retry a paid request automatically** (speech, clone, voice change, sound). It may already have been charged. The exceptions are a 429 in `speakPieces`, and a 429 or 5xx while translating the lines of a dub (`translateWhenFree`), because a refused request is not.
- **A new version of audio only speaks what changed** (`lib/tts/version.ts`): the other parts are cut out of the old MP3 (`joinMp3.ts`) and stay as they are. When the work stops halfway, the parts that are missing are saved with their text and `isMade: false`, so the next version goes on from there and nothing is paid for twice.
- **Finished pieces of a long text or a dub are saved even when a later piece fails**, because they are paid for.
- **`services/ffmpeg.services.ts` is the only place that runs ffmpeg.** Its arguments are fixed names in a temp folder, never a user's file name, and files are opened with `openAsMedia`.
- **Never log action arguments or keys.** `logging.serverFunctions` in `next.config.ts` stays `false`.
- The owner's files are at the top of the storage and everyone else's in `users/<id>`. The whole app shares `users.json`, `settings.json`, `tries.json` and, on Vercel, `usage.json`. A user has `computer.json` with `computer-lists.json`, `speech-queue.json`, `speech-jobs/`, `speech-parts/`, `computer-results/` and `uploads/` for a linked computer, `connections.json` (keys encrypted), `voices.json` (the voices they saved, with their own names, and the sample each was cloned from), `samples/<id>.flac` plus `<id>.json`, and `generations/<id>.mp3` plus `<id>.json` (and `<id>.mp4` for a dubbed video), with its parts in `generation-parts/<id>.json`. A new field in either JSON needs a default, so old files still load. Validate an id as a UUID before it becomes a key.
- Env comes from `getEnv()` in `src/env.ts`, zod from `@/lib/zod`, logging from `@/lib/logger` (the last two are lint-enforced).
- `src/components/ui/` is generated by shadcn. Colours are tokens in `globals.css`, no hex in components.

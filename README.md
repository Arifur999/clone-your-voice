# Voice TTS

A personal text-to-speech app that speaks in your own cloned voice, as a website and as a Windows app with the same panel. The voice comes from free models on your own computer, or from a voice API with your own key. Nothing is sold here: no credits and no payments. The screens are in English and Bangla, with a switch at the top.

**[See what it does, hear an example and watch the learning video](https://clone-your-voice.vercel.app/welcome)**, or open the [learning video](public/learn/en.mp4) here ([বাংলায়](public/learn/bn.mp4)).

| Screen | What it does |
|---|---|
| Welcome | What somebody sees who is not signed in: an example to hear, the learning video, the Windows app and answers to common questions |
| Voice panel | Choose a ready voice, one you gave before or a new one, then a model, and write up to 20,000 characters, from 0.7x to 1.3x speed. Long text is made in parts and joined into one MP3 |
| Change audio | Opens finished speech or a dialogue again. Correct a text, let a part be spoken again, add or remove parts. Only those parts are made, and the old audio stays. When a long text stopped halfway, the rest is made here too |
| Dialogue | Several lines, each with its own voice, as one MP3 |
| Voice changer | Keeps the words, tone and timing of a recording, in another voice |
| Sound effects | Makes a sound of 1 to 30 seconds from a description |
| Dubbing | Gives a video or recording (up to 15 minutes, 200 MB) a new voice, in the same or another language |
| Clone voice | Takes a sample (a file or a recording, up to 3 minutes) and a text, and speaks the text in that voice. A sample that you keep is used again with every other API or model, without giving it a second time |
| Speech to text | Turns a recording into text. A linked computer does it for free, up to 60 minutes at once (30 online) |
| On your computer | Five steps: connect your Windows computer, get VoiceStudio, choose a voice model, get ready to clone, and choose folders with recordings. No key needed |
| API settings | Add providers, change keys and base URLs, add new model ids |

## Providers

| Provider | Speech | Cloning | Speech to text | Translation | Voice changer, sound effects |
|---|---|---|---|---|---|
| [Fish Audio](https://fish.audio/app/api-keys) | Yes | Yes | Yes | No | No |
| [Google Gemini](https://aistudio.google.com/apikey) | Yes | Paid tier | Yes | Yes | No |
| [Cartesia](https://play.cartesia.ai/keys) | Yes | Paid plan | Yes | No | No |
| [fal.ai](https://fal.ai/dashboard/keys) | No | No | No | No | Yes |
| [VoiceStudio](https://github.com/debpalash/VoiceStudio), on your own computer | Yes | Yes | Yes | Yes | No |
| Other (OpenAI format) | Yes | No | Yes | Yes | No |

- Fish Audio's `s3-pro-free` model is $0 with fair-use limits. Its other models are paid.
- Google Gemini has a free tier, where Google may use what you send to improve its products. Cloning needs a paid tier and a second recording, in which the same person reads a consent sentence.
- fal.ai is paid per use, about $0.02 for a minute of voice changing and $0.01 for a sound.
- Choosing a voice plays its first 5 seconds. A voice whose provider has no sample, such as a clone, plays the last audio you made with it.
- "Other" is any API or local server with `/audio/speech`. Speech to text and translation work if it also has `/audio/transcriptions` and `/chat/completions`.

Prices and limits change. Check the provider's own page.

## Free models on your own computer

VoiceStudio is a separate, free app (AGPL-3.0) that runs open voice models. It takes about 7 GB of disk space, and a voice model 0.1 to 19 GB more. There are two ways to use it.

### With the Windows app, also from your phone

1. Download **Voice TTS** on the first page or on the page **On your computer** and open it (Windows 10 or 11, 1.4 MB). Windows does not know it, so it may warn you: press **More info** and **Run anyway**. It installs itself for your Windows account only.
2. Sign in inside the app, with the same account as on the website, and press **Connect**. If VoiceStudio is missing, one more click downloads and installs it. The first time, VoiceStudio asks its own questions in its own window.
3. The page **Voice model** shows what your computer has (processor, memory, graphics card, free space), recommends the model with the best result on it, and lists every other voice model of VoiceStudio. Download one, or cancel or delete it, with one click. A few need steps by hand or another kind of computer, and say so.
4. From then on everything works in the app and on the website, from any device: give a voice, write a text, listen, change it.

- The computer has to be on, with the app next to the clock. Whether it starts with Windows is your choice, and off at first. VoiceStudio itself starts when there is work and closes after 10 minutes without any.
- To clone, a voice model that can clone and a speech-to-text model are needed. The first 6 to 11 seconds of the sample go to your computer, which makes the voice and keeps it.
- You can close the page while it works. The audio and the voice are then waiting for you.
- **From my computer** opens recordings and videos in folders that you chose in the app, also from your phone. Nobody else can, nothing outside those folders is shown, and from the website nothing on the computer can be changed or deleted.
- An account has one computer, and only that account can use it.
- It also does the page **Speech to text** and every step of dubbing: listening, translating and speaking. That needs a speech-to-text model and no key at all. Each step can also be left to an API instead.
- It translates with [Argos Translate](https://github.com/argosopentech/argos-translate), which is part of VoiceStudio. The first time it downloads a language pack, about 70 to 200 MB. The translation is simple, so check the lines.
- The text, the audio and the sample pass through the website. The audio stays in your history and counts towards the free space, and so does a sample that you chose to keep. Any other sample is deleted afterwards.
- To remove it, press **Disconnect** on the website and uninstall Voice TTS in Windows.

### On the computer that runs this app

This app then talks to VoiceStudio directly, at `http://127.0.0.1:3900`.

1. Open **On your computer**. It reads the processor, memory, graphics card and free disk space, and sorts the models into those that run well, slowly or not at all.
2. Press **Download VoiceStudio**. The newest installer for your system comes straight from its GitHub page (about 169 MB). Install and open it, and come back to the page.
3. Download the recommended voice model and the speech-to-text model, and press **Use this model**. Cloning needs both.
4. Clone your voice as usual. The model then shows up on every page.

OmniVoice is the model that speaks Bangla, and its license does not allow commercial use. Each model's license is shown next to it. Only `admin` can use the models of the computer that the app runs on, unless `USERS_MAY_USE_LOCAL_APIS` is `true`.

## How dubbing works

1. The recording is turned into lines, each with its time and speaker, and the lines are translated.
2. You correct the lines and pick a voice for each speaker. A line whose original you changed can be translated again. Nothing has been spoken yet.
3. Each line is spoken and placed where the original was. A line that is too long is sped up by at most 35%, and after that the next line waits.

With a linked computer each of these steps goes on when you close the page. What it has read waits on the page **Dubbing** until you check it, online for one day, and the finished dub is in your history.

With an API each line is one request, and free plans allow only a few a minute. When an API says "too fast", the app waits 20 seconds and goes on, up to 4 times for a line. So a long dub on a free plan can take many minutes: keep the page open.

A video comes back as an MP4 with the new sound, and always as an MP3 too. The lips do not change. Choosing the same language on both sides keeps the words and only changes the voice.

## Run it

Needs Node 22+, pnpm and [ffmpeg](https://ffmpeg.org/download.html). Google Gemini, the voice changer, sound effects and dubbing do not work without ffmpeg.

1. `pnpm install`
2. Copy `.env.example` to `.env.local` and fill in `APP_PASSWORD` and `SESSION_SECRET`.
3. `npm run build && npm run start`, open http://localhost:3000 and sign in with the name `admin` and `APP_PASSWORD`. (`npm run dev` is for changing the code. It shows warnings on the page that normal use does not need, for example about browser extensions.)
4. Open **API settings**, choose a provider and paste its key. The app tests the key before saving it.
5. Open **Clone voice**, add a sample of your voice and write a text.

Recording works on `localhost` and on https pages, because browsers block the mic elsewhere.

## Other users

People can make their own account with **Create an account** on the sign-in page. You (`admin`) can close that under **Users**, and add people there yourself. Someone you add gets an invite link, which works once and for 7 days, and chooses their own password there. A forgotten password is replaced the same way, with **Reset password**.

- Every user adds their own API keys, so each pays for their own use. Nobody sees another user's keys, voices or audio in the app.
- Whoever runs the app has the saved data and `SESSION_SECRET`, so they could read the saved keys. Tell your users that.
- Everybody agrees to the terms (`/terms`) once: that they only clone voices they may use, and what is saved where. They are in `src/components/modules/Terms/TermsText.tsx`, in plain words. No lawyer has checked them, so read them before you open the app to many people. After changing what they say, raise `TERMS_VERSION` in `src/lib/terms.ts`, and everybody is asked again.
- Users can only add APIs on the internet. An API on localhost or the home network is for `admin`, unless `USERS_MAY_USE_LOCAL_APIS=true`.
- Someone on the same network can open `http://<this computer's IP>:3000`, but browsers block the mic there, so they can only upload. Everyone else needs the app online.

## Online, on Vercel

The app runs on Vercel's free Hobby plan, which is for personal use only. It needs two kinds of storage, because Vercel has no disk:

1. Import the GitHub repository as a Vercel project.
2. Under **Storage**, connect a Neon Postgres database (gives `DATABASE_URL`) and a **private** Blob store (gives `BLOB_READ_WRITE_TOKEN`), both in Singapore like the app (`vercel.json`).
3. Add `APP_PASSWORD` and `SESSION_SECRET` under **Settings > Environment Variables**. Take new ones, not those of your computer. Anyone on the internet can try the password, so make it long.
4. Add `ENABLE_EXPERIMENTAL_COREPACK=1` as well, so Vercel uses this project's pnpm version.
5. Deploy. `scripts/prepare-cloud.mjs` makes the table and adds ffmpeg. `/api/health` then says whether the storage, ffmpeg and waking a linked computer work.

It is a separate app with its own accounts, keys and audio. Nothing is copied from your computer.

| | On your computer | On Vercel |
|---|---|---|
| Dubbing | 15 minutes, 200 MB | 5 minutes, 100 MB |
| One job | no limit | stops after about 3 minutes and saves what is done |
| Space for a user | no limit | 100 MB, and 200 saved files a month |

The free Blob store holds 1 GB and takes 2,000 saved files a month. Past that Vercel stops it for 30 days, so the app stops saving a little earlier by itself. The numbers are in `src/services/budget.services.ts`. Recordings over 4 MB go straight to Blob, and are deleted there after a day or two.

The app takes 1,000 accounts (`MAX_USERS`) and, online, 50 linked computers (`MAX_COMPUTERS`). Vercel gives 1,000,000 free requests a month, and a linked computer asks all day whether there is work. So the more of them there are, the less often each one asks: every 20 seconds with up to 5, about every 3 minutes with 50. That is how long the first task of a visit may wait.

## Where things are stored

On your computer everything is in `DATA_DIR` (default `./data`): audio and its details in `generations/`, providers in `connections.json`, users in `users.json` (passwords only as scrypt hashes). Samples that are kept are in `samples/`, and what the parts of an audio say is in `generation-parts/`. Every user but `admin` has their own folder in `users/<id>/`, with the same names in it. API keys are encrypted with `SESSION_SECRET`. If you change that secret, enter the keys again.

A linked computer is in `computer.json`, with its token only as a hash, and its work waits in `speech-queue.json`. What it wrote down is in `computer-results/`, and the recording of a dub in `uploads/`, until you delete it. The Windows app keeps its own token and where the chosen folders are in `%LOCALAPPDATA%\Voice TTS Helper` (its first name), the token encrypted for your Windows account.

## Try it without an account

`npm run dev:mock` starts the app with fake providers that return test tones. The password is in `.env.mock`, and the base URLs to use are at the top of `scripts/dev-mock.mjs`. `node scripts/mock-voicestudio.mjs` is a fake VoiceStudio, for the page **On your computer**.

The Windows app is in `helper/`, in C# for the .NET Framework that every Windows 10 and 11 has. It shows the website in Microsoft's WebView2, which Windows 11 and most of Windows 10 have. Without it, the app has a small window of its own and is connected with a code. `npm run build:helper` compiles it to `public/Voice-TTS.exe` with the compiler that comes with Windows. `--portable <folder>` starts it without installing anything, to try it. On GitHub, `windows-app.yml` builds it again for every change in `helper/`.

It is not signed yet, because a certificate needs the identity of a person. [helper/SIGNING.md](helper/SIGNING.md) has the two ways to get one, and `npm run sign:helper` signs with it.

## Add a provider in code

1. Add it to `src/lib/providers/catalog.ts`, with the `tasks` it can do.
2. Write its client next to `src/services/providers/fish.ts`, following `provider.types.ts`.
3. List the client in `src/services/providers/index.ts`. A test checks that its functions match its `tasks`.

## Change or add a text

Every text on the screen is in `src/lib/i18n/bn.ts`, the English next to the Bangla. In the code the English is the name of the text: `t("Delete {name}?", { name })`. A text that is missing there, or a missing `{name}`, is a type error.

## License

[MIT](LICENSE). On Vercel the app downloads a build of [FFmpeg](https://ffmpeg.org), which has its own license (GPL). The Windows app contains Microsoft's WebView2, whose license is in `helper/webview2/LICENSE.txt`. The voices in `public/learn/` were made with [OmniVoice](https://huggingface.co/k2-fsa/OmniVoice), a model for non-commercial use (CC BY-NC 4.0), so use those recordings and videos only that way.

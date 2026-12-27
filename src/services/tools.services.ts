import "server-only";
import type { Connection, SpeechOptions, Voice } from "@/types/tts.types";
import type { User } from "@/types/user.types";
import { assertRoom } from "./budget.services";
import { toMp3 } from "./ffmpeg.services";
import { saveGeneration } from "./generations.services";
import { providerMethod } from "./providers";

// About 12 seconds aloud. English, because every provider speaks it: the voice changer only
// listens to how the voice sounds, not to the words.
const REFERENCE_TEXT =
  "Good morning, and thank you for being here today. I would like to tell you a short story about a quiet town by the river, where the evenings are long and nobody is ever in a hurry.";

// Both answer with the id of the saved audio.

interface ChangeVoiceInput {
  changer: Connection;
  modelId: string;
  recording: File;
  // The wanted voice, and the API that can speak in it.
  speaker: Connection;
  voice: Voice;
  speech: SpeechOptions;
}

export const changeVoice = async (user: User, { changer, modelId, recording, speaker, voice, speech }: ChangeVoiceInput): Promise<string> => {
  await assertRoom(user);
  const source = await toMp3(Buffer.from(await recording.arrayBuffer()));
  const reference = await providerMethod(speaker, "synthesize")(speaker, { ...speech, text: REFERENCE_TEXT, voiceId: voice.id });
  const mp3 = await providerMethod(changer, "changeVoice")(changer, { modelId, recording: source, reference });
  return saveGeneration(
    user,
    {
      kind: "changed",
      text: recording.name,
      characters: 0,
      connectionId: changer.id,
      connectionName: changer.name,
      modelId,
      voiceId: voice.id,
      voiceName: voice.name,
    },
    mp3,
  );
};

export const makeSound = async (user: User, connection: Connection, sound: { modelId: string; prompt: string; seconds: number }): Promise<string> => {
  await assertRoom(user);
  const mp3 = await providerMethod(connection, "makeSound")(connection, sound);
  return saveGeneration(
    user,
    {
      kind: "sound",
      text: sound.prompt,
      characters: 0,
      connectionId: connection.id,
      connectionName: connection.name,
      modelId: sound.modelId,
      voiceId: "",
      voiceName: "",
    },
    mp3,
  );
};

import { localModel } from "./models";

// Some models on a computer have voices of their own. Such a voice has the id "<model>/<voice>".
const SEPARATOR = "/";

export const toModelVoiceId = (modelId: string, voice: string) => `${modelId}${SEPARATOR}${voice}`;

// Null for every other voice, also of an API that happens to use the same character.
export const readModelVoice = (voiceId: string) => {
  const [modelId = "", ...rest] = voiceId.split(SEPARATOR);
  return localModel(modelId) && rest.length > 0 ? { modelId, voice: rest.join(SEPARATOR) } : null;
};

// A model with voices of its own cannot copy another one, and no other model knows its voices.
export const canSpeakWith = (modelId: string, voiceId: string) => {
  const own = readModelVoice(voiceId);
  return own ? own.modelId === modelId : localModel(modelId)?.clones !== false;
};

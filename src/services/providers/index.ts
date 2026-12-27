import "server-only";
import type { ProviderId } from "@/lib/providers/catalog";
import type { Connection } from "@/types/tts.types";
import { cartesiaProvider } from "./cartesia";
import { falProvider } from "./fal";
import { fishProvider } from "./fish";
import { googleProvider } from "./google";
import { ProviderError } from "./http";
import { openaiCompatibleProvider } from "./openaiCompatible";
import type { SpeechProvider } from "./provider.types";
import { voicestudioProvider } from "./voicestudio";

export const PROVIDER_CLIENTS: Record<ProviderId, SpeechProvider> = {
  fish: fishProvider,
  google: googleProvider,
  cartesia: cartesiaProvider,
  fal: falProvider,
  voicestudio: voicestudioProvider,
  openai: openaiCompatibleProvider,
};

// The provider's function for one job, or an error the user can act on when it has none.
export const providerMethod = <M extends keyof SpeechProvider>(connection: Connection, method: M) => {
  const run = PROVIDER_CLIENTS[connection.provider][method];
  if (!run) throw new ProviderError({ key: "{api} cannot do this. Choose another API.", values: { api: connection.name } });
  return run as NonNullable<SpeechProvider[M]>;
};

export { ProviderError } from "./http";

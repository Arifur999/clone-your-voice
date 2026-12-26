import "server-only";
import { IS_CLOUD } from "@/lib/limits";
import { cloudStorage } from "./cloud";
import { localStorage } from "./local";
import type { Storage } from "./storage.types";

export const storage: Storage = IS_CLOUD ? cloudStorage : localStorage;

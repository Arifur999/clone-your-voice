import "server-only";
import { z } from "@/lib/zod";
import { storage } from "./storage";

// Choices of the owner that count for the whole app.

const KEY = "settings.json";
const settingsSchema = z.object({ isSignUpOpen: z.boolean().default(true) });

export const getSettings = async () => settingsSchema.parse((await storage.readJson(KEY)) ?? {});

export const setSignUpOpen = async (isSignUpOpen: boolean) =>
  storage.changeJson(KEY, (saved) => ({ ...settingsSchema.parse(saved ?? {}), isSignUpOpen }));

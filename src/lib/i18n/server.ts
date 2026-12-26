import "server-only";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { LANGUAGE_COOKIE, toUiLanguage } from "./language";
import { TRANSLATORS, type AppText } from "./text";

export const getUiLanguage = async () => toUiLanguage((await cookies()).get(LANGUAGE_COOKIE)?.value);

// The name on the browser tab: export const generateMetadata = pageTitle("Dubbing");
export const pageTitle = (title: AppText, more?: Metadata) => async (): Promise<Metadata> => ({
  ...more,
  title: TRANSLATORS[await getUiLanguage()](title),
});

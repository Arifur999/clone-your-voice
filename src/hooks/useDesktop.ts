"use client";

import { useSyncExternalStore } from "react";
import { followDesktop, readDesktop } from "@/lib/desktop/bridge";

// The Windows app around this page. Null in a normal browser.
export const useDesktop = () => useSyncExternalStore(followDesktop, readDesktop, () => null);

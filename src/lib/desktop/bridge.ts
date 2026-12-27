import type { SharedFolder } from "@/types/computer.types";

// The Windows app shows this website in a window of its own (helper/PanelWindow.cs). There the
// page can ask for what a browser may not do, and hears how the app on that computer is doing.

export interface DesktopState {
  // Null when that computer is not linked to an account.
  computerId: string | null;
  isLinking: boolean;
  problem: DesktopProblem | null;
  // Null when it cannot be chosen.
  startsWithWindows: boolean | null;
  // What the website may look into.
  folders: SharedFolder[];
}

export type DesktopProblem = "wrong-code" | "too-many" | "full" | "no-website" | "no-internet";

type DesktopMessage =
  | { type: "hello" }
  // The page needs that computer now, and it may only look for work every 20 seconds.
  | { type: "look" }
  | { type: "language"; language: string }
  | { type: "link"; code: string }
  | { type: "choose-folder" }
  | { type: "remove-folder"; id: string }
  | { type: "start-with-windows"; isOn: boolean };

interface Host {
  postMessage: (message: DesktopMessage) => void;
  addEventListener: (type: "message", listener: (event: MessageEvent) => void) => void;
  removeEventListener: (type: "message", listener: (event: MessageEvent) => void) => void;
}

// Undefined in every normal browser.
const findHost = () => (window as { chrome?: { webview?: Host } }).chrome?.webview;

export const tellDesktop = (message: DesktopMessage) => findHost()?.postMessage(message);

let state: DesktopState | null = null;
const listeners = new Set<() => void>();

const receive = ({ data }: MessageEvent) => {
  if (data?.type !== "state") return;
  state = data;
  listeners.forEach((listener) => listener());
};

export const readDesktop = () => state;

export const followDesktop = (listener: () => void) => {
  if (listeners.size === 0) {
    findHost()?.addEventListener("message", receive);
    // It answers with its state.
    tellDesktop({ type: "hello" });
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) findHost()?.removeEventListener("message", receive);
  };
};

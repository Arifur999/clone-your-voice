import type { AppText } from "./i18n/text";

// For work of many parts that is saved as far as it got, and what can be done about the rest.

export const SAVED_BELOW: AppText = "The finished part is saved below.";
export const CHANGE_LATER: AppText = "The finished part is saved below. Press the pencil there to make the rest.";
export const PRESS_AGAIN: AppText = "What is finished is saved. Press the button again to make the rest.";

export const describeStop = ({ piecesDone, piecesTotal }: { piecesDone: number; piecesTotal: number }, reason: AppText, rest: AppText): AppText => ({
  key: "Stopped after part {done} of {total}: {reason} {rest}",
  values: { done: piecesDone, total: piecesTotal, reason: { text: reason }, rest: { text: rest } },
});

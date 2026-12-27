// Set by next.config.ts. On Vercel the app has no disk, and every request ends after 5 minutes.
export const IS_CLOUD = process.env.NEXT_PUBLIC_IS_CLOUD === "1";

export const MAX_TEXT_LENGTH = 20_000;

// Longer text is sent in pieces, so a failure halfway only loses the piece in progress.
export const PIECE_LENGTH = 2_500;

export const MAX_DIALOGUE_LINES = 50;

// A long text has many of them, because a linked computer speaks short ones.
export const MAX_PARTS = 200;

export const SPEED = { min: 0.7, max: 1.3, step: 0.05, normal: 1 };

// Every provider asks for at least 10 seconds. Three minutes is about the most that fits in
// Cartesia's 16 MB, and more does not make a clone better.
export const CLIP_SECONDS = { min: 10, max: 180 };

export const MAX_SOUND_PROMPT = 500;
export const SOUND_SECONDS = { min: 1, max: 30, normal: 8 };

// 15 minutes is the longest recording that every provider can split by speaker.
export const MAX_DUB_SECONDS = (IS_CLOUD ? 5 : 15) * 60;
export const MAX_DUB_LINES = 400;

// Of a recording that a linked computer writes down. Its parts wait in the database.
export const MAX_LISTENING_SECONDS = (IS_CLOUD ? 30 : 60) * 60;

// Texts and lines that a linked computer wrote down, of each kind. The oldest one goes when there is
// a new one.
export const MAX_READINGS = 20;

export const MAX_UPLOAD_BYTES = 50 * 1024 * 1024;
// next.config.ts allows slightly more, to leave room for the rest of the form.
export const MAX_VIDEO_BYTES = (IS_CLOUD ? 100 : 200) * 1024 * 1024;

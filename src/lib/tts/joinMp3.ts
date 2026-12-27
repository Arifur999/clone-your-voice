// Joins MP3 files that share one format into a single playable file.
// Frames can simply follow each other, but each file may also start with an ID3 tag and an
// "Info" frame holding that file's own length. Left in, players show the first piece's
// duration for the whole audio.

// MPEG-1 is used at 32 kHz and up, MPEG-2 at 16 to 24 kHz. Both are Layer III.
const MPEG1 = {
  bitratesKbps: [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320],
  sampleRates: [44_100, 48_000, 32_000],
  bytesPerKbit: 144_000,
};
const MPEG2 = {
  bitratesKbps: [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160],
  sampleRates: [22_050, 24_000, 16_000],
  bytesPerKbit: 72_000,
};

const id3TagLength = (mp3: Buffer) => {
  if (mp3.length < 10 || mp3.toString("latin1", 0, 3) !== "ID3") return 0;
  // The size is stored 7 bits per byte and leaves out the 10-byte header.
  const size = [6, 7, 8, 9].reduce((total, offset) => (total << 7) | (mp3.readUInt8(offset) & 0x7f), 0);
  return size + 10;
};

// Length of the MP3 frame at the start, or 0 when there is none.
const frameLength = (mp3: Buffer) => {
  if (mp3.length < 4) return 0;
  // The last bit only says whether a checksum follows.
  const sync = mp3.readUInt16BE(0) & 0xfffe;
  const format = sync === 0xfffa ? MPEG1 : sync === 0xfff2 ? MPEG2 : null;
  const flags = mp3.readUInt8(2);
  const bitrate = format?.bitratesKbps[flags >> 4];
  const sampleRate = format?.sampleRates[(flags >> 2) & 0b11];
  if (!format || !bitrate || !sampleRate) return 0;
  return Math.floor((format.bytesPerKbit * bitrate) / sampleRate) + ((flags >> 1) & 1);
};

const audioFrames = (mp3: Buffer) => {
  const audio = mp3.subarray(id3TagLength(mp3));
  const firstFrame = audio.subarray(0, frameLength(audio));
  const isInfoFrame = firstFrame.includes("Info") || firstFrame.includes("Xing");
  return isInfoFrame ? audio.subarray(firstFrame.length) : audio;
};

// Also answers how many bytes of the result each file takes, so it can be cut out again later.
export const joinMp3 = (files: Buffer[]): { mp3: Buffer; sizes: number[] } => {
  const [only] = files;
  if (files.length === 1 && only) return { mp3: only, sizes: [only.length] };
  const parts = files.map(audioFrames);
  return { mp3: Buffer.concat(parts), sizes: parts.map(({ length }) => length) };
};

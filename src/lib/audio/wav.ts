// Packs one channel of audio (-1 to 1) into a 16-bit WAV file.
export const encodeWav = (samples: Float32Array, sampleRate: number): ArrayBuffer => {
  const BYTES_PER_SAMPLE = 2;
  const HEADER_LENGTH = 44;
  const dataLength = samples.length * BYTES_PER_SAMPLE;
  const buffer = new ArrayBuffer(HEADER_LENGTH + dataLength);
  const view = new DataView(buffer);
  const writeText = (offset: number, text: string) => [...text].forEach((char, i) => view.setUint8(offset + i, char.charCodeAt(0)));

  writeText(0, "RIFF");
  view.setUint32(4, HEADER_LENGTH - 8 + dataLength, true);
  writeText(8, "WAVEfmt ");
  view.setUint32(16, 16, true); // length of the format section
  view.setUint16(20, 1, true); // uncompressed
  view.setUint16(22, 1, true); // one channel
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * BYTES_PER_SAMPLE, true);
  view.setUint16(32, BYTES_PER_SAMPLE, true);
  view.setUint16(34, 16, true); // bits per sample
  writeText(36, "data");
  view.setUint32(40, dataLength, true);

  samples.forEach((sample, i) => {
    const limited = Math.max(-1, Math.min(1, sample));
    view.setInt16(HEADER_LENGTH + i * BYTES_PER_SAMPLE, Math.round(limited * 0x7fff), true);
  });
  return buffer;
};

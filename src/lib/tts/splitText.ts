// Best place to cut first: a blank line, then the end of a sentence (। is the Bangla full
// stop) or a line, then any space.
const BREAKS = [/\n\s*\n/g, /[।॥.!?…]["'”’)\]]*\s+|\n/g, /\s+/g];

const lastBreak = (text: string, pattern: RegExp, limit: number) => {
  let cut = 0;
  for (const match of text.matchAll(pattern)) {
    if (match.index > limit) break;
    // The whitespace is trimmed afterwards, so only the visible part has to fit.
    if (match.index + match[0].trimEnd().length <= limit) cut = match.index + match[0].length;
  }
  return cut;
};

// Text without a single space: cut between whole characters, because a Bangla letter and its
// vowel sign are separate code points.
const lastWholeCharacter = (text: string, limit: number) => {
  let cut = 0;
  for (const { index } of new Intl.Segmenter("bn", { granularity: "grapheme" }).segment(text)) {
    if (index > limit) break;
    cut = index;
  }
  return cut || limit;
};

const findCut = (text: string, limit: number) => {
  const [paragraph, sentence, space] = BREAKS.map((pattern) => lastBreak(text, pattern, limit));
  // A paragraph or sentence that ends very early would leave a tiny piece, so look further.
  const preferred = [paragraph, sentence].find((cut) => cut !== undefined && cut >= limit / 2);
  return preferred ?? (space || lastWholeCharacter(text, limit));
};

export const splitText = (text: string, maxLength: number): string[] => {
  const pieces: string[] = [];
  let rest = text.trim();

  while (rest.length > maxLength) {
    const cut = findCut(rest, maxLength);
    pieces.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }

  if (rest) pieces.push(rest);
  return pieces;
};

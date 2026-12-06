type SplitNarration = {
  /** The story, with a blank line between paragraphs */
  story: string;
  /** Everything from the first storyteller section's label onward, or "" */
  hidden: string;
};

/** A line that is only a short label ending in a colon, maybe bold or a heading */
const LABEL_ONLY =
  /^#*\s*[*_]*\s*[\p{L}][\p{L}'’ &/-]{0,40}[*_]*\s*:\s*[*_]*$/u;

/** A line starting with one of the storyteller's own labels, text or not */
const KNOWN_LABEL =
  /^#*\s*[*_]*\s*(secret notes|notes|character thoughts|thoughts|ooc|author['’]?s note|evaluation|where and when|suggested actions)\s*[*_]*\s*:/iu;

const startsSection = (line: string) =>
  LABEL_ONLY.test(line) || KNOWN_LABEL.test(line);

/**
 * Splits the storyteller's plain-text narration, finished or still being
 * written, into the story and any sections it wrote after it.
 */
export const splitNarration = (text: string): SplitNarration => {
  const lines = text
    .trimStart()
    .replace(/^#+[^\n]*/, "")
    .replace(/^narration:/i, "")
    .split(/\r?\n/)
    .map((line) => line.trim());
  const sectionStart = lines.findIndex(startsSection);
  const storyLines = sectionStart === -1 ? lines : lines.slice(0, sectionStart);
  const hiddenLines = sectionStart === -1 ? [] : lines.slice(sectionStart);

  return {
    story: storyLines.filter(Boolean).join("\n\n"),
    hidden: hiddenLines.join("\n").trim(),
  };
};

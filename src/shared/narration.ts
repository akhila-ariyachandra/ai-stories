type SplitNarration = {
  narration: string;
  secretNotes: string;
};

const SPECIFIC_LABELS = [
  "secret notes",
  "character thoughts",
  "ooc",
  "author's note",
  "authors note",
  "evaluation",
  "where and when",
  "suggested actions",
];

const COMMON_LABELS = ["notes", "thoughts"];

const KNOWN_LABELS = [...SPECIFIC_LABELS, ...COMMON_LABELS];

const MARKERS = /^(?<heading>#*)\s*(?<bold>[*_]*)\s*(?<rest>.*)$/u;

const LABEL =
  /^(?<label>[\p{L}][\p{L}'’ &/-]{0,40}?)\s*[*_]*\s*:\s*[*_]*\s*(?<text>.*)$/u;

const UNFINISHED_LABEL = /^([\p{L}][\p{L}'’ &/-]{0,40}[*_]*)?$/u;

const normalize = (label: string) => label.toLowerCase().replaceAll("’", "'");

const startsSection = (line: string) => {
  const { heading, bold, rest } = MARKERS.exec(line)?.groups ?? {};
  const { label, text } = LABEL.exec(rest ?? "")?.groups ?? {};

  if (!label) {
    return false;
  }

  if (SPECIFIC_LABELS.includes(normalize(label))) {
    return true;
  }

  return (
    !text &&
    (COMMON_LABELS.includes(normalize(label)) ||
      Boolean(heading) ||
      Boolean(bold))
  );
};

// Holds back any start of a known label, so a short story word such as "No"
// or "Th" waits for its next few letters before it shows.
const mightStartSection = (line: string) => {
  const { heading, bold, rest = "" } = MARKERS.exec(line)?.groups ?? {};

  if (heading || bold) {
    return UNFINISHED_LABEL.test(rest);
  }

  return (
    rest !== "" &&
    KNOWN_LABELS.some((label) => label.startsWith(normalize(rest)))
  );
};

const STOCK_PROMPTS = [
  "what do you do",
  "what do you do now",
  "what do you do next",
  "what will you do",
  "what will you do now",
  "what will you do next",
  "what's your next move",
  "how do you respond",
];

const bareWords = (line: string) =>
  normalize(line)
    .replaceAll(/[*_]/gu, "")
    .replace(/[\s?.…]+$/u, "");

const isStockPrompt = (line: string) => STOCK_PROMPTS.includes(bareWords(line));

const mightBeStockPrompt = (line: string) => {
  const words = bareWords(line);

  return (
    words !== "" && STOCK_PROMPTS.some((prompt) => prompt.startsWith(words))
  );
};

export const splitNarration = (
  text: string,
  { streaming = false } = {},
): SplitNarration => {
  const lines = text
    .trimStart()
    .replace(/^#*\s*[*_]*\s*narration\s*[*_]*\s*:[*_]*/i, "")
    .split(/\r?\n/)
    .map((line) => line.trim());

  if (lines[0]?.startsWith("#") && !startsSection(lines[0])) {
    lines[0] = "";
  }

  const sectionStart = lines.findIndex(startsSection);
  const storyEnd = sectionStart === -1 ? lines.length : sectionStart;
  const storyLines = lines.slice(0, storyEnd);

  const lastLine = storyLines.at(-1) ?? "";

  if (
    streaming &&
    storyEnd === lines.length &&
    (mightStartSection(lastLine) || mightBeStockPrompt(lastLine))
  ) {
    storyLines.pop();
  }

  const paragraphs = storyLines.filter(Boolean);

  if (isStockPrompt(paragraphs.at(-1) ?? "")) {
    paragraphs.pop();
  }

  return {
    narration: paragraphs.join("\n\n"),
    secretNotes: lines.slice(storyEnd).join("\n").trim(),
  };
};

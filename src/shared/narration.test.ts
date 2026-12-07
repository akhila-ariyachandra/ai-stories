import { describe, expect, it } from "vitest";
import { splitNarration } from "./narration";

const story = (text: string) => splitNarration(text).narration;

describe("splitNarration", () => {
  describe("the story", () => {
    it("splits at line breaks and joins the paragraphs with a blank line, hiding nothing", () => {
      expect(
        splitNarration("You wake.\nThe lamp is out.\r\nSomething knocks."),
      ).toEqual({
        narration: "You wake.\n\nThe lamp is out.\n\nSomething knocks.",
        secretNotes: "",
      });
    });

    it("trims each paragraph and drops empty ones", () => {
      expect(story("\n  You wake.  \n\n   \n\n\tThe lamp is out.\n\n")).toBe(
        "You wake.\n\nThe lamp is out.",
      );
    });

    it.each([
      [
        "Narration: You wake.\nThe lamp is out.",
        "You wake.\n\nThe lamp is out.",
      ],
      ["narration:\n\nYou wake.", "You wake."],
      ["## Narration:\nYou wake.", "You wake."],
      ["**Narration:** You wake.", "You wake."],
    ])(
      'removes a leading "Narration:" label, plain, as a heading or in bold: %j',
      (text, expected) => {
        expect(splitNarration(text)).toEqual({
          narration: expected,
          secretNotes: "",
        });
      },
    );

    it("removes a leading markdown heading", () => {
      expect(story("## Narration\n\nYou wake.\nThe lamp is out.")).toBe(
        "You wake.\n\nThe lamp is out.",
      );
      expect(story("\n# Narration\nYou wake.")).toBe("You wake.");
    });

    it("keeps speech whole, quotes and all", () => {
      expect(
        story(
          '"Well," Marta says, "your brother left at dawn."\n\n"Where to?" she asks.',
        ),
      ).toBe(
        '"Well," Marta says, "your brother left at dawn."\n\n"Where to?" she asks.',
      );
    });

    it("turns text still being written into the narration so far", () => {
      expect(story("")).toBe("");
      expect(story("You wake.\n\nThe la")).toBe("You wake.\n\nThe la");
    });

    it("treats text as finished unless told it is still being written", () => {
      expect(story("You wake.\nSecret no")).toBe("You wake.\n\nSecret no");
    });
  });

  it.each([
    "Secret notes:",
    "OOC:",
    "**Character thoughts:**",
    "**Character thoughts**:",
    "## Notes:",
    "### **Plans:**",
  ])("hides a section starting at a line with only the label %s", (label) => {
    expect(
      splitNarration(
        `You wake.\nThe lamp is out.\n\n${label}\nMarta is lying.\n\nShe fears the keeper.`,
      ),
    ).toEqual({
      narration: "You wake.\n\nThe lamp is out.",
      secretNotes: `${label}\nMarta is lying.\n\nShe fears the keeper.`,
    });
  });

  it.each([
    "Secret notes: Marta is lying.",
    "SECRET NOTES: Marta is lying.",
    "**Character thoughts:** Marta is lying.",
    "OOC: Marta is lying.",
    "Author's note: Marta is lying.",
    "Evaluation: Marta is lying.",
    "Where and when: The Gull tavern, night",
    "Suggested actions: You press her.",
  ])("hides a section starting with the known label in %s", (line) => {
    expect(splitNarration(`You wake.\n${line}\nMore notes.`)).toEqual({
      narration: "You wake.",
      secretNotes: `${line}\nMore notes.`,
    });
  });

  it("keeps dialogue with a name and a colon as story", () => {
    const text = 'Marta: "Not here."\nKeeper: "Then where?"';

    expect(splitNarration(text)).toEqual({
      narration: 'Marta: "Not here."\n\nKeeper: "Then where?"',
      secretNotes: "",
    });
  });

  it.each([
    'She leans close and whispers:\n"Run."',
    "The sign reads:\nNO ENTRY",
    'Marta:\n"Not here."',
    "Notes: the paper is blank.",
    "Thoughts: none of them good.",
    "Marta turns, eyes narrowed:\nShe waits.",
    "Plans:\nThere are none.",
  ])("keeps a plain line ending in a colon as story: %j", (text) => {
    expect(splitNarration(`You wake.\n${text}`)).toEqual({
      narration: ["You wake.", ...text.split("\n")].join("\n\n"),
      secretNotes: "",
    });
  });

  it.each(["**Plans:**", "**Plans**:", "## Plans:", "### **Plans:**"])(
    "hides a section starting at an unknown label alone on its line in bold or as a heading: %s",
    (label) => {
      expect(splitNarration(`You wake.\n${label}\nRaid the inn.`)).toEqual({
        narration: "You wake.",
        secretNotes: `${label}\nRaid the inn.`,
      });
    },
  );

  it("keeps an unknown bold label with text after it as story", () => {
    expect(splitNarration("You wake.\n**Plans:** Raid the inn.")).toEqual({
      narration: "You wake.\n\n**Plans:** Raid the inn.",
      secretNotes: "",
    });
  });

  it("leaves no story when the text is only a section", () => {
    expect(splitNarration("\nSecret notes: Marta is lying.\n")).toEqual({
      narration: "",
      secretNotes: "Secret notes: Marta is lying.",
    });
    expect(splitNarration("## Narration\n**Thoughts:**\nShe lies.")).toEqual({
      narration: "",
      secretNotes: "**Thoughts:**\nShe lies.",
    });
    expect(splitNarration("## Secret notes:\nMarta lies.")).toEqual({
      narration: "",
      secretNotes: "## Secret notes:\nMarta lies.",
    });
    expect(splitNarration("## Plans:\nRaid the inn.")).toEqual({
      narration: "",
      secretNotes: "## Plans:\nRaid the inn.",
    });
  });

  it.each(["**Character thoughts:", "Secret notes: Mar", "OOC:"])(
    "hides a label as soon as it appears in text still being written: %s",
    (partial) => {
      expect(splitNarration(`You wake.\n\n${partial}`)).toEqual({
        narration: "You wake.",
        secretNotes: partial,
      });
    },
  );

  describe("text still being written", () => {
    const streamed = (text: string) =>
      splitNarration(text, { streaming: true }).narration;

    it.each([
      "Secret no",
      "Secret notes",
      "secret",
      "OO",
      "**Character thou",
      "**Plans",
      "## Pl",
      "##",
      "**",
    ])("holds back an unfinished line that could start a label: %j", (line) => {
      expect(streamed(`You wake.\n\n${line}`)).toBe("You wake.");
    });

    it.each(["She whisp", "The note", "Notes: the pap", 'Marta: "No'])(
      "shows an unfinished line that can't start a label: %j",
      (line) => {
        expect(streamed(`You wake.\n${line}`)).toBe(`You wake.\n\n${line}`);
      },
    );

    it("shows a finished line that only looked like a label start", () => {
      expect(streamed("You wake.\nSecret\n")).toBe("You wake.\n\nSecret");
    });
  });

  describe("a closing stock prompt", () => {
    it.each([
      "What do you do?",
      "What do you do now?",
      "What will you do?",
      "What will you do next?",
      "What's your next move?",
      "How do you respond?",
    ])("drops %j at the end", (prompt) => {
      expect(splitNarration(`You wake.\n\n${prompt}`)).toEqual({
        narration: "You wake.",
        secretNotes: "",
      });
    });

    it("drops every stock prompt in a row at the end", () => {
      expect(
        story("You wake.\n\nWhat do you do?\n\n**What will you do next?**"),
      ).toBe("You wake.");
    });

    it.each([
      "WHAT DO YOU DO?",
      "**What do you do?**",
      "*What will you do next?*",
      "What do you do...?",
      "What do you do?...",
      "What do you do…",
      "**What’s your next move?…**",
    ])(
      "drops %j ignoring case, bold markers and a trailing ellipsis",
      (prompt) => {
        expect(story(`You wake.\n${prompt}`)).toBe("You wake.");
      },
    );

    it.each(['"What do you do?"', "“What will you do?” Marta asks."])(
      "keeps a question in quotes at the end: %j",
      (line) => {
        expect(story(`You wake.\n${line}`)).toBe(`You wake.\n\n${line}`);
      },
    );

    it("keeps a stock prompt in the middle of the story", () => {
      expect(story("You wake.\nWhat do you do?\nThe lamp gutters.")).toBe(
        "You wake.\n\nWhat do you do?\n\nThe lamp gutters.",
      );
    });

    it("keeps a stock prompt after a storyteller section in that section", () => {
      expect(
        splitNarration("You wake.\nSecret notes: Marta lies.\nWhat do you do?"),
      ).toEqual({
        narration: "You wake.",
        secretNotes: "Secret notes: Marta lies.\nWhat do you do?",
      });
    });

    it("drops it from narration that is still being written", () => {
      expect(
        splitNarration("You wake.\nWhat do you do?", { streaming: true })
          .narration,
      ).toBe("You wake.");
    });

    it.each(["What do you", "How do", "what will you do n", "**What’s your"])(
      "holds back an unfinished last paragraph that starts like one: %j",
      (line) => {
        expect(
          splitNarration(`You wake.\n\n${line}`, { streaming: true }).narration,
        ).toBe("You wake.");
      },
    );

    it("shows the held-back start once more story follows", () => {
      expect(
        splitNarration("You wake.\nWhat do you mean, gone?\nShe", {
          streaming: true,
        }).narration,
      ).toBe("You wake.\n\nWhat do you mean, gone?\n\nShe");
      expect(
        splitNarration("You wake.\nWhat do you mean", { streaming: true })
          .narration,
      ).toBe("You wake.\n\nWhat do you mean");
    });

    it("shows an unfinished start once the narration ends", () => {
      expect(story("You wake.\nWhat do you")).toBe("You wake.\n\nWhat do you");
    });
  });
});

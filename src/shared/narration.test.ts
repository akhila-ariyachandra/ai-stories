import { describe, expect, it } from "vitest";
import { splitNarration } from "./narration";

const story = (text: string) => splitNarration(text).story;

describe("splitNarration", () => {
  describe("the story", () => {
    it("splits at line breaks and joins the paragraphs with a blank line", () => {
      expect(story("You wake.\nThe lamp is out.\r\nSomething knocks.")).toBe(
        "You wake.\n\nThe lamp is out.\n\nSomething knocks.",
      );
    });

    it("trims each paragraph and drops empty ones", () => {
      expect(story("\n  You wake.  \n\n   \n\n\tThe lamp is out.\n\n")).toBe(
        "You wake.\n\nThe lamp is out.",
      );
    });

    it('removes a leading "Narration:" label', () => {
      expect(story("Narration: You wake.\nThe lamp is out.")).toBe(
        "You wake.\n\nThe lamp is out.",
      );
      expect(story("narration:\n\nYou wake.")).toBe("You wake.");
    });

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
      story: "You wake.\n\nThe lamp is out.",
      hidden: `${label}\nMarta is lying.\n\nShe fears the keeper.`,
    });
  });

  it.each([
    "Secret notes: Marta is lying.",
    "SECRET NOTES: Marta is lying.",
    "Notes: Marta is lying.",
    "**Character thoughts:** Marta is lying.",
    "Thoughts: Marta is lying.",
    "OOC: Marta is lying.",
    "Author's note: Marta is lying.",
    "Evaluation: Marta is lying.",
    "Where and when: The Gull tavern, night",
    "Suggested actions: You press her.",
  ])("hides a section starting with the known label in %s", (line) => {
    expect(splitNarration(`You wake.\n${line}\nMore notes.`)).toEqual({
      story: "You wake.",
      hidden: `${line}\nMore notes.`,
    });
  });

  it("keeps dialogue with a name and a colon as story", () => {
    const text = 'Marta: "Not here."\nKeeper: "Then where?"';

    expect(splitNarration(text)).toEqual({
      story: 'Marta: "Not here."\n\nKeeper: "Then where?"',
      hidden: "",
    });
  });

  it("leaves no story when the text is only a section", () => {
    expect(splitNarration("\nSecret notes: Marta is lying.\n")).toEqual({
      story: "",
      hidden: "Secret notes: Marta is lying.",
    });
    expect(splitNarration("## Narration\n**Thoughts:**\nShe lies.")).toEqual({
      story: "",
      hidden: "**Thoughts:**\nShe lies.",
    });
  });

  it.each(["**Character thoughts:", "Secret notes: Mar", "OOC:"])(
    "hides a label as soon as it appears in text still being written: %s",
    (partial) => {
      expect(splitNarration(`You wake.\n\n${partial}`)).toEqual({
        story: "You wake.",
        hidden: partial,
      });
    },
  );

  it("hides nothing when there is no section", () => {
    expect(splitNarration("You wake.\nThe lamp is out.")).toEqual({
      story: "You wake.\n\nThe lamp is out.",
      hidden: "",
    });
  });
});

import { MockLanguageModelV4 } from "ai/test";
import { resolve } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { openDatabase, setDb } from "./db";
import { generateWorld, getWorld, listWorlds } from "./worlds";

type LanguageModelV4CallOptions = Parameters<
  MockLanguageModelV4["doGenerate"]
>[0];

/**
 * The world generator's model, replaced by the AI SDK's mock model. It gives
 * the scripted reply, and every request is recorded.
 */
const generator = vi.hoisted(() => ({
  reply: "",
  requests: [] as LanguageModelV4CallOptions[],
}));

vi.mock("./llm", () => ({
  getStoryModel: () =>
    new MockLanguageModelV4({
      doGenerate: (options) => {
        generator.requests.push(options);

        return Promise.resolve({
          content: [{ type: "text", text: generator.reply }],
          finishReason: { unified: "stop" as const, raw: undefined },
          usage: {
            inputTokens: {
              total: 1,
              noCache: 1,
              cacheRead: undefined,
              cacheWrite: undefined,
            },
            outputTokens: { total: 1, text: 1, reasoning: undefined },
          },
          warnings: [],
        });
      },
    }),
}));

const migrationsFolder = resolve(import.meta.dirname, "../../drizzle");

const skills = [
  { name: "Swordplay", level: 4 },
  { name: "Etiquette", level: 2 },
  { name: "Stealth", level: 1 },
];

const npc = (name: string) => ({
  name,
  summary: `${name} lives here.`,
  detail: "",
  appearance: "",
  location: "Rell",
  secret: "",
});

/** A generated world as the model writes it */
const reply = {
  title: "The Drowned Crown",
  description: "A harbour city sinking into the sea.",
  background: "The city of Rell floods a little more each night.",
  firstAction: "Look around.",
  objective: "Find the drowned crown.",
  authorStyle: "Gothic, slow, rain-soaked.",
  mainInstructions: "Keep the tide rising.",
  playableCharacters: [
    { name: "Ser Aldric", description: "A disgraced knight.", skills },
    { name: "Vess", description: "A smuggler.", skills },
  ],
  npcs: [npc("Marta"), npc("The Harbourmaster"), npc("Old Tom")],
  trackedItems: [
    {
      name: "Gold",
      varName: "Gold Coins",
      description: "Coins you carry",
      type: "number",
      initialValue: "10",
      updateInstructions: "Change when spent or found.",
    },
  ],
};

/** Everything the generator was told, instructions and prompt together */
const toldText = () =>
  (generator.requests[0]?.prompt ?? [])
    .map(({ content }) =>
      typeof content === "string"
        ? content
        : content.map((part) => ("text" in part ? part.text : "")).join("\n"),
    )
    .join("\n");

beforeEach(() => {
  setDb(openDatabase(":memory:", migrationsFolder));
  generator.requests = [];
  generator.reply = JSON.stringify(reply);
});

describe("generateWorld", () => {
  it("shows the model the response format, Characters list included", async () => {
    await generateWorld("A sinking harbour city");

    const told = toldText();

    expect(told).toContain("## Response format");
    expect(told).toMatch(
      /- playableCharacters \(list of 2–3 objects\): .*choose to play as/,
    );
    expect(told).toMatch(/- npcs \(list of 3–6 objects\)/);
  });

  it("tells the model who the Characters and NPCs are", async () => {
    await generateWorld("A sinking harbour city");

    const told = toldText();

    expect(told).toMatch(/Characters are the 2–3 people the player chooses/);
    expect(told).toMatch(/NPCs are the people the player meets/);
    expect(told).toMatch(/No one is both a Character and an NPC/);
    expect(told).toMatch(
      /Background and First action fit any of the Characters/,
    );
    expect(told).toMatch(/- background: .*never name or describe one/);
    expect(told).toMatch(/- firstAction: .*never name or describe one/);
  });

  it("saves the Characters as its Characters and the NPCs as its NPCs", async () => {
    const { id } = await generateWorld("A sinking harbour city");
    const { data } = getWorld(id);

    expect(data.characters.every(({ id }) => id !== "")).toBe(true);
    expect(data.characters).toMatchObject([
      {
        name: "Ser Aldric",
        description: "A disgraced knight.",
        skills: [
          { name: "Swordplay", level: 4, hidden: false },
          { name: "Etiquette", level: 2, hidden: false },
          { name: "Stealth", level: 1, hidden: false },
        ],
      },
      { name: "Vess", description: "A smuggler." },
    ]);
    expect(data.npcs.map(({ name }) => name)).toEqual([
      "Marta",
      "The Harbourmaster",
      "Old Tom",
    ]);
    expect(data.npcs[0]).toMatchObject({
      summary: "Marta lives here.",
      location: "Rell",
    });
  });

  it("drops a Character that is also an NPC, ignoring case and spaces, and keeps the NPC", async () => {
    generator.reply = JSON.stringify({
      ...reply,
      playableCharacters: [
        ...reply.playableCharacters,
        { name: "  marta ", description: "The innkeeper.", skills },
      ],
    });

    const { id } = await generateWorld("A sinking harbour city");
    const { data } = getWorld(id);

    expect(data.characters.map(({ name }) => name)).toEqual([
      "Ser Aldric",
      "Vess",
    ]);
    expect(data.npcs.map(({ name }) => name)).toEqual([
      "Marta",
      "The Harbourmaster",
      "Old Tom",
    ]);
  });

  it("fails and saves nothing when every Character is also an NPC", async () => {
    generator.reply = JSON.stringify({
      ...reply,
      playableCharacters: [
        { name: "MARTA", description: "The innkeeper.", skills },
        { name: "old tom", description: "A fisherman.", skills },
      ],
    });

    await expect(generateWorld("A sinking harbour city")).rejects.toThrow(
      /no Characters to play as/,
    );
    expect(listWorlds()).toEqual([]);
  });
});

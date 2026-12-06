import { emptyWorld } from "@shared/world";
import { MockLanguageModelV4 } from "ai/test";
import { resolve } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { openDatabase, setDb } from "./db";
import {
  finishReason,
  type ModelRequest,
  promptText,
  usage,
} from "./test-model";
import { generateWorld, getWorld, listWorlds } from "./worlds";

// Worlds import Electron for their file dialogs, which these tests never open
vi.mock("electron", () => ({ BrowserWindow: {}, dialog: {} }));

const generator = vi.hoisted(() => ({
  reply: "",
  requests: [] as ModelRequest[],
}));

vi.mock("./llm", () => ({
  getStoryModel: () =>
    new MockLanguageModelV4({
      doGenerate: (options) => {
        generator.requests.push(options);

        return Promise.resolve({
          content: [{ type: "text", text: generator.reply }],
          finishReason,
          usage,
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

const toldText = () => promptText(generator.requests[0]);

beforeEach(() => {
  setDb(openDatabase(":memory:", migrationsFolder));
  generator.requests = [];
  generator.reply = JSON.stringify(reply);
});

describe("generateWorld", () => {
  it("sends the idea and shows the model every field of the response format, in order", async () => {
    await generateWorld("A sinking harbour city");

    const told = toldText();
    const fields = told
      .slice(told.indexOf("## Response format"))
      .split("\n")
      .filter((line) => line.startsWith("- "))
      .map((line) => /^- (\w+)/.exec(line)?.[1]);

    expect(told).toMatch(/\nA sinking harbour city$/);
    expect(fields).toEqual([
      "title",
      "description",
      "background",
      "firstAction",
      "objective",
      "authorStyle",
      "mainInstructions",
      "playableCharacters",
      "npcs",
      "trackedItems",
    ]);
    expect(told).toMatch(
      /^- playableCharacters \(list of 2–3 objects\): .*choose to play as/m,
    );
    expect(told).toMatch(/^- npcs \(list of 3–6 objects\): /m);
  });

  it("tells the model who the Characters and NPCs are", async () => {
    await generateWorld("A sinking harbour city");

    const told = toldText().split("\n");

    expect(told).toEqual(
      expect.arrayContaining([
        expect.stringMatching(
          /^- Characters are the people the player chooses/,
        ),
        expect.stringMatching(/^- NPCs are the people the player meets/),
        "- No one is both a Character and an NPC.",
        expect.stringMatching(
          /^- The Background and First action fit any of the Characters/,
        ),
        expect.stringMatching(/^- background: .*never name or describe one/),
        expect.stringMatching(/^- firstAction: .*never name or describe one/),
      ]),
    );
  });

  it("saves the Characters as its Characters and the NPCs as its NPCs", async () => {
    const { id } = await generateWorld("A sinking harbour city");
    const { data } = getWorld(id);
    const anyId = expect.any(String) as string;
    const visibleSkills = skills.map((skill) => ({ ...skill, hidden: false }));

    expect(data.characters).toEqual([
      {
        id: anyId,
        name: "Ser Aldric",
        description: "A disgraced knight.",
        skills: visibleSkills,
      },
      {
        id: anyId,
        name: "Vess",
        description: "A smuggler.",
        skills: visibleSkills,
      },
    ]);
    expect(new Set(data.characters.map(({ id }) => id)).size).toBe(2);
    expect(data.characters.map(({ id }) => id)).not.toContain("");
    expect(data.npcs).toEqual(
      reply.npcs.map((npc) => ({ ...npc, id: anyId, aliases: "" })),
    );
  });

  it("saves the rest of the world as written, with tracked variable names in snake case", async () => {
    const { id } = await generateWorld("A sinking harbour city");
    const { data } = getWorld(id);

    expect(data).toEqual({
      ...emptyWorld(),
      characters: data.characters,
      npcs: data.npcs,
      title: "The Drowned Crown",
      description: "A harbour city sinking into the sea.",
      background: "The city of Rell floods a little more each night.",
      firstAction: "Look around.",
      objective: "Find the drowned crown.",
      authorStyle: "Gothic, slow, rain-soaked.",
      mainInstructions: "Keep the tide rising.",
      trackedItems: [
        {
          id: expect.any(String) as string,
          name: "Gold",
          varName: "gold_coins",
          description: "Coins you carry",
          type: "number",
          visibility: "everyone",
          autoUpdate: true,
          updateInstructions: "Change when spent or found.",
          initialValue: "10",
          characterInitialValues: {},
        },
      ],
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

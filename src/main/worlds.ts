import type { WorldDetail, WorldSummary } from "@shared/game";
import {
  emptyNpc,
  emptyTrackedItem,
  emptyWorld,
  newId,
  type World,
  worldSchema,
} from "@shared/world";
import { generateText, Output } from "ai";
import { desc, eq } from "drizzle-orm";
import { BrowserWindow, dialog } from "electron";
import { readFile, writeFile } from "node:fs/promises";
import { z } from "zod";
import { getDb } from "./db";
import { worlds } from "./db/schema";
import { describeResponseFormat } from "./engine/prompt";
import { getStoryModel } from "./llm";
import { getSettings } from "./settings";

type WorldRow = typeof worlds.$inferSelect;

const toSummary = (row: WorldRow): WorldSummary => ({
  id: row.id,
  title: row.title,
  description: row.description,
  version: row.version,
  createdAt: row.createdAt.getTime(),
  updatedAt: row.updatedAt.getTime(),
});

const toDetail = (row: WorldRow): WorldDetail => ({
  ...toSummary(row),
  // Fill in fields added after the world was saved
  data: { ...emptyWorld(), ...row.data },
});

export const listWorlds = (): WorldSummary[] =>
  getDb()
    .select()
    .from(worlds)
    .orderBy(desc(worlds.updatedAt))
    .all()
    .map(toSummary);

export const getWorld = (id: string): WorldDetail => {
  const row = getDb().select().from(worlds).where(eq(worlds.id, id)).get();

  if (!row) {
    throw new Error("World not found");
  }

  return toDetail(row);
};

export const createWorld = (data: World): WorldDetail => {
  const parsed = worldSchema.parse(data);
  const row = getDb()
    .insert(worlds)
    .values({
      id: newId(),
      title: parsed.title,
      description: parsed.description,
      data: parsed,
    })
    .returning()
    .get();

  return toDetail(row);
};

export const updateWorld = (id: string, data: World): WorldDetail => {
  const parsed = worldSchema.parse(data);
  const current = getWorld(id);
  const row = getDb()
    .update(worlds)
    .set({
      title: parsed.title,
      description: parsed.description,
      data: parsed,
      version: current.version + 1,
    })
    .where(eq(worlds.id, id))
    .returning()
    .get();

  return toDetail(row);
};

export const removeWorld = (id: string): void => {
  getDb().delete(worlds).where(eq(worlds.id, id)).run();
};

const generatedWorldSchema = z.object({
  title: z.string().describe("The world's name"),
  description: z
    .string()
    .describe("One or two enticing sentences for the world card"),
  background: z
    .string()
    .describe(
      "The storyteller's private setup for the opening situation, never shown to the player, written in second person, 2-4 paragraphs. It fits any of the Characters, and must never name or describe one.",
    ),
  firstAction: z
    .string()
    .describe(
      "The player's first action, e.g. 'Look around.' It fits any of the Characters, and must never name or describe one.",
    ),
  objective: z.string().describe("The player's overall goal"),
  authorStyle: z
    .string()
    .describe("Genre, tone, era and prose style for the storyteller"),
  mainInstructions: z
    .string()
    .describe(
      "Detailed rules for the storyteller: setting, factions, mechanics, how to pace and challenge the player",
    ),
  playableCharacters: z
    .array(
      z.object({
        name: z.string(),
        description: z.string(),
        skills: z
          .array(
            z.object({
              name: z.string(),
              level: z.number().int().min(0).max(5),
            }),
          )
          .describe("3-5 skills relevant to this world, levels 0-5"),
      }),
    )
    .min(2)
    .max(3)
    .describe(
      "The Characters: the people the player can choose to play as, each a different way into the same story. Never someone the player will meet.",
    ),
  npcs: z
    .array(
      z.object({
        name: z.string(),
        summary: z.string(),
        detail: z.string(),
        appearance: z.string(),
        location: z.string(),
        secret: z.string(),
      }),
    )
    .min(3)
    .max(6)
    .describe(
      "The NPCs: the important people the player meets, played by the storyteller. Never one of the Characters.",
    ),
  trackedItems: z
    .array(
      z.object({
        name: z.string(),
        varName: z.string().describe("snake_case identifier"),
        description: z.string(),
        type: z.enum(["text", "number"]),
        initialValue: z.string(),
        updateInstructions: z.string(),
      }),
    )
    .describe(
      "2-4 values worth tracking, e.g. health, gold, inventory, reputation",
    ),
});

const generatorInstructions = [
  "You design worlds for an AI-driven interactive fiction game. Create a rich, coherent, playable setting with clear stakes from the user's idea.",
  "",
  "## Who's who",
  "- Characters are the 2–3 people the player chooses between to play as. Each is a different way into the same story.",
  "- NPCs are the people the player meets. The storyteller plays them.",
  "- No one is both a Character and an NPC.",
  "- The Background and First action fit any of the Characters, and never name or describe one.",
  "",
  describeResponseFormat(generatedWorldSchema),
].join("\n");

export const generateWorld = async (prompt: string): Promise<WorldDetail> => {
  const { output } = await generateText({
    model: getStoryModel(getSettings()),
    output: Output.object({ schema: generatedWorldSchema }),
    temperature: 0.9,
    instructions: generatorInstructions,
    prompt,
  });

  const sameName = (name: string) => name.trim().toLowerCase();
  const npcNames = new Set(output.npcs.map(({ name }) => sameName(name)));
  const playableCharacters = output.playableCharacters.filter(
    ({ name }) => !npcNames.has(sameName(name)),
  );

  if (playableCharacters.length === 0) {
    throw new Error("The generated world had no Characters to play as");
  }

  return createWorld({
    ...emptyWorld(),
    title: output.title,
    description: output.description,
    background: output.background,
    firstAction: output.firstAction,
    objective: output.objective,
    authorStyle: output.authorStyle,
    mainInstructions: output.mainInstructions,
    characters: playableCharacters.map((character) => ({
      id: newId(),
      name: character.name,
      description: character.description,
      skills: character.skills.map((skill) => ({ ...skill, hidden: false })),
    })),
    npcs: output.npcs.map((npc) => ({ ...emptyNpc(), ...npc })),
    trackedItems: output.trackedItems.map((item) => ({
      ...emptyTrackedItem(),
      ...item,
      varName: item.varName.replace(/\W+/g, "_").toLowerCase(),
    })),
  });
};

const focusedWindow = () =>
  BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0];

export const exportWorld = async (id: string): Promise<boolean> => {
  const world = getWorld(id);
  const window = focusedWindow();
  const options = {
    defaultPath: `${world.title.replace(/[^\w -]+/g, "")}.json`,
    filters: [{ name: "World", extensions: ["json"] }],
  };
  const { canceled, filePath } = window
    ? await dialog.showSaveDialog(window, options)
    : await dialog.showSaveDialog(options);

  if (canceled || !filePath) {
    return false;
  }

  await writeFile(filePath, JSON.stringify(world.data, null, 2), "utf8");

  return true;
};

export const importWorld = async (): Promise<WorldDetail | null> => {
  const window = focusedWindow();
  const options = {
    properties: ["openFile" as const],
    filters: [{ name: "World", extensions: ["json"] }],
  };
  const { canceled, filePaths } = window
    ? await dialog.showOpenDialog(window, options)
    : await dialog.showOpenDialog(options);
  const [filePath] = filePaths;

  if (canceled || !filePath) {
    return null;
  }

  const json: unknown = JSON.parse(await readFile(filePath, "utf8"));
  const data = worldSchema.parse({
    ...emptyWorld(),
    ...(typeof json === "object" ? json : {}),
  });

  return createWorld(data);
};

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
  title: z.string(),
  description: z
    .string()
    .describe("One or two enticing sentences for the world card"),
  background: z
    .string()
    .describe(
      "The storyteller's private setup for the opening situation, never shown to the player, written in second person, 2-4 paragraphs",
    ),
  firstAction: z
    .string()
    .describe("The player's first action, e.g. 'Look around.'"),
  objective: z.string().describe("The player's overall goal"),
  authorStyle: z
    .string()
    .describe("Genre, tone, era and prose style for the storyteller"),
  mainInstructions: z
    .string()
    .describe(
      "Detailed rules for the storyteller: setting, factions, mechanics, how to pace and challenge the player",
    ),
  characters: z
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
    .describe("2-3 playable characters"),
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
    .describe("3-6 important non-player characters"),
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

export const generateWorld = async (prompt: string): Promise<WorldDetail> => {
  const { output } = await generateText({
    model: getStoryModel(getSettings()),
    output: Output.object({ schema: generatedWorldSchema }),
    temperature: 0.9,
    instructions:
      "You design worlds for an AI-driven interactive fiction game. Create a rich, coherent, playable setting with clear stakes from the user's idea.",
    prompt,
  });

  return createWorld({
    ...emptyWorld(),
    title: output.title,
    description: output.description,
    background: output.background,
    firstAction: output.firstAction,
    objective: output.objective,
    authorStyle: output.authorStyle,
    mainInstructions: output.mainInstructions,
    characters: output.characters.map((character) => ({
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

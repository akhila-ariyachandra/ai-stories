import type { Api } from "@shared/api";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import type { createAgent } from "@ui-sdk/react/agent";
import type { ReactNode } from "react";
import { vi } from "vitest";
import { ConfirmHost } from "../components/ui";
import { RouterProvider } from "../lib/router";

type DeepPartial<T> = { [K in keyof T]?: Partial<T[K]> };

const unexpected = (name: string) =>
  vi.fn(() => Promise.reject(new Error(`Unexpected call to ${name}`)));

/** Installs a mock window.api where every method rejects unless overridden */
export const mockApi = (overrides: DeepPartial<Api> = {}): Api => {
  const api: Api = {
    worlds: {
      list: unexpected("worlds.list"),
      get: unexpected("worlds.get"),
      create: unexpected("worlds.create"),
      update: unexpected("worlds.update"),
      remove: unexpected("worlds.remove"),
      generate: unexpected("worlds.generate"),
      exportJson: unexpected("worlds.exportJson"),
      importJson: unexpected("worlds.importJson"),
      ...overrides.worlds,
    },
    games: {
      list: unexpected("games.list"),
      get: unexpected("games.get"),
      start: unexpected("games.start"),
      remove: unexpected("games.remove"),
      turn: unexpected("games.turn"),
      beginStory: unexpected("games.beginStory"),
      loadFromTurn: unexpected("games.loadFromTurn"),
      setViewedTurn: unexpected("games.setViewedTurn"),
      setTracked: unexpected("games.setTracked"),
      onProgress: () => () => undefined,
      ...overrides.games,
    },
    settings: {
      get: unexpected("settings.get"),
      update: unexpected("settings.update"),
      listModels: unexpected("settings.listModels"),
      ...overrides.settings,
    },
  };

  window.api = api;

  return api;
};

export const renderWithApp = (ui: ReactNode) => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider>
        {ui}
        <ConfirmHost />
      </RouterProvider>
    </QueryClientProvider>,
  );
};

export const controlNames = (agent: ReturnType<typeof createAgent>) =>
  agent
    .snapshot()
    .filter((entry) => !entry.offPage && entry.component !== "more")
    .map((entry) => entry.label);

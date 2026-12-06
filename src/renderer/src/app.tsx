import { Button } from "@ui-sdk/react/button";
import { ConfirmHost } from "./components/ui";
import { RouterProvider, useRouter } from "./lib/router";
import { GamePage } from "./pages/game";
import { HomePage } from "./pages/home";
import { SettingsPage } from "./pages/settings";
import { StartGamePage } from "./pages/start-game";
import { WorldEditorPage } from "./pages/world-editor";

const Page = () => {
  const { route } = useRouter();

  switch (route.name) {
    case "home":
      return <HomePage />;
    case "settings":
      return <SettingsPage />;
    case "world":
      return <WorldEditorPage key={route.worldId} worldId={route.worldId} />;
    case "start":
      return <StartGamePage key={route.worldId} worldId={route.worldId} />;
    case "game":
      return <GamePage key={route.gameId} gameId={route.gameId} />;
  }
};

const Nav = () => {
  const { route, navigate } = useRouter();

  const item = (name: "home" | "settings", label: string) => (
    <Button
      aria-current={route.name === name ? "page" : undefined}
      className="border-transparent bg-transparent text-stone-400 hover:text-stone-100 aria-[current=page]:bg-stone-800 aria-[current=page]:text-stone-100"
      onClick={() => {
        navigate({ name });
      }}
    >
      {label}
    </Button>
  );

  return (
    <nav
      aria-label="Main"
      className="flex h-12 shrink-0 items-center gap-2 border-b border-stone-800 px-4"
    >
      <span className="mr-4 font-serif text-lg font-semibold text-amber-400">
        AI Stories
      </span>
      {item("home", "Library")}
      {item("settings", "Settings")}
    </nav>
  );
};

export const App = () => (
  <RouterProvider>
    <div className="flex h-full flex-col">
      <Nav />
      <main className="min-h-0 flex-1 overflow-y-auto">
        <Page />
      </main>
    </div>
    <ConfirmHost />
  </RouterProvider>
);

import { createContext, use, useState, type ReactNode } from "react";

export type Route =
  | { name: "home" }
  | { name: "settings" }
  | { name: "world"; worldId: string }
  | { name: "start"; worldId: string }
  | { name: "game"; gameId: string };

type RouterValue = {
  route: Route;
  navigate: (route: Route) => void;
};

const RouterContext = createContext<RouterValue | null>(null);

export const RouterProvider = ({ children }: { children: ReactNode }) => {
  const [route, setRoute] = useState<Route>({ name: "home" });

  return (
    <RouterContext value={{ route, navigate: setRoute }}>
      {children}
    </RouterContext>
  );
};

export const useRouter = (): RouterValue => {
  const value = use(RouterContext);

  if (!value) {
    throw new Error("useRouter must be used inside RouterProvider");
  }

  return value;
};

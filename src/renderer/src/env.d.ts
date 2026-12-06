/// <reference types="vite/client" />
import type { Api } from "@shared/api";

declare global {
  // eslint-disable-next-line @typescript-eslint/consistent-type-definitions -- declaration merging needs an interface
  interface Window {
    api: Api;
  }
}

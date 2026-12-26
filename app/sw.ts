/// <reference lib="webworker" />

import { NetworkOnly, Serwist, type PrecacheEntry } from "serwist";

declare const self: ServiceWorkerGlobalScope & {
  __SW_MANIFEST: PrecacheEntry[] | undefined;
};

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: true,
  clientsClaim: true,
  runtimeCaching: [
    {
      // Network failures get an offline page; HTTP responses pass through unchanged.
      matcher: ({ sameOrigin, request, url }) =>
        sameOrigin &&
        request.mode === "navigate" &&
        url.pathname !== "/api" &&
        !url.pathname.startsWith("/api/"),
      handler: new NetworkOnly(),
    },
  ],
  fallbacks: {
    entries: [
      { url: "/offline.html", matcher: ({ request }) => request.mode === "navigate" },
    ],
  },
});

serwist.addEventListeners();

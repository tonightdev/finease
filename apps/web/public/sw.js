const CACHE_NAME = "finease-cache-v7";
const STATIC_ASSETS = [
  "/favicon.svg",
  "/icon-192x192.png",
  "/icon-512x512.png",
  "/offline.html",
];

// Check if running on localhost / loopback
const isLocalhost = Boolean(
  self.location.hostname === "localhost" ||
  self.location.hostname === "[::1]" ||
  self.location.hostname.match(
    /^127(?:\.(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)){3}$/,
  ),
);

// 1. Install Event: Resilient pre-cache static assets
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      console.log("[SW] Pre-caching static assets");
      return Promise.allSettled(
        STATIC_ASSETS.map((asset) =>
          cache.add(asset).catch((err) => {
            console.warn(
              "[SW] Pre-cache skipped for:",
              asset,
              err?.message || err,
            );
          }),
        ),
      );
    }),
  );
  self.skipWaiting();
});

// 2. Activate Event: Cleanup old caches
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cache) => {
          if (cache !== CACHE_NAME) {
            console.log("[SW] Deleting old cache:", cache);
            return caches.delete(cache);
          }
        }),
      );
    }),
  );
  event.waitUntil(self.clients.claim());
});

// 3. Fetch Event. API responses are never cached here, so figures always come
// from the server; the app keeps its own copy for offline viewing.
const MAX_CACHED_FILES = 250;
const PAGE_TIMEOUT_MS = 4000;

const store = async (key, response) => {
  const cache = await caches.open(CACHE_NAME);
  await cache.put(key, response);
  // Files of earlier versions would otherwise pile up. Oldest go first.
  const keys = await cache.keys();
  const removable = keys.filter(
    (entry) => !STATIC_ASSETS.includes(new URL(entry.url).pathname),
  );
  await Promise.all(
    removable
      .slice(0, Math.max(0, keys.length - MAX_CACHED_FILES))
      .map((entry) => cache.delete(entry)),
  );
};

// Built files have a unique name per version, so a cached one is never outdated.
const cacheFirst = async (event) => {
  const cached = await caches.match(event.request);
  if (cached) return cached;
  const response = await fetch(event.request);
  if (response.ok) {
    event.waitUntil(store(event.request, response.clone()).catch(() => {}));
  }
  return response;
};

// Newest page first; the last seen copy when offline or on a very slow network.
const networkFirstPage = async (event, pathname) => {
  const cached = await caches.match(pathname);
  const network = fetch(event.request).then((response) => {
    const type = response.headers.get("content-type") || "";
    if (response.ok && !response.redirected && type.includes("text/html")) {
      event.waitUntil(store(pathname, response.clone()).catch(() => {}));
    }
    return response;
  });
  try {
    if (!cached) return await network;
    const timeout = new Promise((resolve) =>
      setTimeout(() => resolve(cached), PAGE_TIMEOUT_MS),
    );
    return await Promise.race([network, timeout]);
  } catch {
    return cached || (await caches.match("/offline.html")) || Response.error();
  }
};

self.addEventListener("fetch", (event) => {
  const { request } = event;

  // In local development, bypass caching to avoid blocking fast refreshes
  if (isLocalhost || request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(networkFirstPage(event, url.pathname));
    return;
  }

  if (
    url.pathname.startsWith("/_next/static/") ||
    STATIC_ASSETS.includes(url.pathname)
  ) {
    event.respondWith(cacheFirst(event));
  }
});

// 4. Notification System: Push Notification Handling
self.addEventListener("push", (event) => {
  let data = {};
  if (event.data) {
    try {
      data = event.data.json();
    } catch {
      data = { body: event.data.text() };
    }
  }

  const title = data.title || "FinEase Alert";
  const options = {
    body: data.body || "You have an update from FinEase.",
    icon: data.icon || "/icon-192x192.png",
    badge: "/icon-192x192.png",
    data: {
      url: data.url || "/dashboard",
    },
    tag: data.tag || "finease-alert",
    renotify: true,
  };

  // Only include vibrate on platforms where supported
  if (typeof navigator !== "undefined" && "vibrate" in navigator) {
    options.vibrate = [100, 50, 100];
  }

  event.waitUntil(
    self.registration.showNotification(title, options).catch((err) => {
      console.error(
        "[SW] showNotification failed with options, retrying basic:",
        err,
      );
      return self.registration.showNotification(title, {
        body: data.body || "You have an update from FinEase.",
        icon: "/icon-192x192.png",
      });
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  if (event.action === "close") return;

  const targetUrl = event.notification.data?.url || "/dashboard";

  event.waitUntil(
    clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if ("focus" in client) {
            if (client.url.includes(targetUrl)) {
              return client.focus();
            }
          }
        }
        if (clients.openWindow) {
          return clients.openWindow(targetUrl);
        }
      }),
  );
});

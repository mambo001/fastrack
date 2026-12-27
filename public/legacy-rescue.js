// One-time repair for installs made before the service worker was generated
// by the build. The old hand-written worker cached index.html forever in
// "fastrack-v1", so after a deploy those installs were stuck on a page that
// asked for a bundle that no longer existed. When this worker replaces the old
// one, drop that cache and reload the open pages so they get the current
// build. Later updates never find the old cache, so this does nothing for them.
const LEGACY_CACHE = "fastrack-v1";

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      if (!(await caches.has(LEGACY_CACHE))) return;
      await caches.delete(LEGACY_CACHE);
      await self.clients.claim();
      const pages = await self.clients.matchAll({ type: "window" });
      // Deliberately not awaited. This worker serves those reloads, and it
      // only starts answering requests once activation has finished, so
      // waiting for them here would never end.
      for (const page of pages) {
        page.navigate(page.url).catch(() => undefined);
      }
    })(),
  );
});

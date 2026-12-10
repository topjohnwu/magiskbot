import { ghOwner as gh } from './env.js';

const MAGISK_REPO = { owner: 'topjohnwu', repo: 'Magisk' };
const CACHE_KEY_RE = /^(.+)-[0-9a-f]{40,}$/i;

export async function purgeOutdatedCache() {
  const { data } = await gh.actions.getActionsCacheList({
    ...MAGISK_REPO,
    per_page: 100,
  });

  const groups = new Map<string, typeof data.actions_caches>();
  for (const cache of data.actions_caches) {
    const prefix = cache.key?.match(CACHE_KEY_RE)?.[1];
    if (!prefix) continue;
    const key = `${cache.ref ?? ''}:${prefix}`;
    const list = groups.get(key) ?? [];
    list.push(cache);
    groups.set(key, list);
  }

  const operations = [];
  for (const caches of groups.values()) {
    caches.sort(
      (a, b) =>
        new Date(a.last_accessed_at!).getTime() -
        new Date(b.last_accessed_at!).getTime(),
    );
    if (caches.length > 1) {
      // Pop out the latest cache
      caches.pop();
      // Actually remove the outdated caches
      operations.push(
        ...caches.map((cache) => {
          console.log(`Removing ${cache.key}`);
          return gh.actions.deleteActionsCacheById({
            ...MAGISK_REPO,
            cache_id: cache.id!,
          });
        }),
      );
    }
  }
  return Promise.all(operations);
}

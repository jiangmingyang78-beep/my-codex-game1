export function createContentRegistry(catalogDefinitions) {
  const contentById = new Map();
  const contentByKey = new Map();
  for (const rows of Object.values(catalogDefinitions)) {
    for (const [id, group, key, name] of rows) {
      const lookup = `${group}:${key}`;
      const entry = Object.freeze({ id, group, key, name });
      contentById.set(id, entry);
      contentByKey.set(lookup, entry);
    }
  }

  function contentEntry(group, key) {
    const entry = contentByKey.get(`${group}:${key}`);
    if (!entry)
      throw new Error(
        `The remains of the forest were not registered: ${group}:${key}`,
      );
    return entry;
  }

  const contentId = (group, key) => contentEntry(group, key).id;

  function defineContent(group, key, properties) {
    const { id, name } = contentEntry(group, key);
    return { ...properties, contentId: id, name };
  }

  function defineContentGroup(group, entries) {
    return Object.fromEntries(
      Object.entries(entries).map(([key, properties]) => [
        key,
        defineContent(group, key, properties),
      ]),
    );
  }

  return {
    contentById,
    contentByKey,
    contentEntry,
    contentId,
    defineContent,
    defineContentGroup,
  };
}

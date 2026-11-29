import type { RevisionStore } from "./runSaveJournal";

/** An origin-private file stores the revision and pending slot updates. */
export async function openRevisionFile(
  key: string,
  create: boolean,
): Promise<RevisionStore | undefined> {
  try {
    const directory = await navigator.storage.getDirectory();
    const handle = await directory.getFileHandle(
      `emberwood-save-${encodeURIComponent(key)}.json`,
      { create },
    );
    if (typeof handle.createWritable !== "function") return undefined;
    const text = await (await handle.getFile()).text();
    return {
      revision: text ? JSON.parse(text) : undefined,
      async publish(revision) {
        const stream = await handle.createWritable();
        try {
          await stream.write(revision ? JSON.stringify(revision) : "");
          await stream.close();
        } catch (error) {
          await stream.abort().catch(() => {});
          throw error;
        }
      },
    };
  } catch {
    return undefined;
  }
}

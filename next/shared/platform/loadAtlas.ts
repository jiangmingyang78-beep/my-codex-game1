import { decodeAtlas } from "../atlas";
import type { Atlas } from "../contracts";
import atlasUrl from "../data/atlas-6047.bin?url";

export async function loadAtlas(): Promise<Atlas> {
  const response = await fetch(atlasUrl);
  if (!response.ok) throw new Error(`atlas request failed with status ${response.status}`);
  return decodeAtlas(await response.arrayBuffer());
}

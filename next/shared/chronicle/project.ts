import type { ChronicleDraft, WorldFacts } from "../contracts";

type Structure = WorldFacts["structures"][number];

export function project(events: readonly ChronicleDraft[]): WorldFacts {
  let runs = 0;
  let longColdsPassed = 0;
  let canal: WorldFacts["canal"] = null;
  let mill: WorldFacts["mill"] = null;
  let grove: WorldFacts["grove"] = null;
  let hearth: WorldFacts["hearth"] = null;
  const knowledge = new Set<string>();
  const relics = new Set<string>();
  const names = new Set<string>();
  const sitesRead = new Set<string>();
  // A Map keeps each id where it was first seen, even while it is not standing.
  const structures = new Map<string, Structure | null>();

  for (const { body } of events) {
    switch (body.type) {
      case "past.run_ended":
        runs++;
        break;
      case "past.knowledge_found":
        knowledge.add(body.knowledgeId);
        break;
      case "past.relic_recovered":
        relics.add(body.relicId);
        break;
      case "past.name_recorded":
        names.add(body.nameId);
        break;
      case "present.canal_set":
        canal = body.route;
        break;
      case "present.mill_set":
        mill = body.use;
        break;
      case "present.grove_set":
        grove = body.care;
        break;
      case "present.hearth_set":
        hearth = body.use;
        break;
      case "present.structure_set": {
        const { structureId, kind, cell, standing } = body;
        structures.set(structureId, standing ? { structureId, kind, cell: { ...cell } } : null);
        break;
      }
      case "future.site_read":
        sitesRead.add(body.siteId);
        break;
      case "future.long_cold_passed":
        longColdsPassed++;
        break;
      default:
        body satisfies never;
    }
  }

  return {
    runs,
    knowledge: [...knowledge],
    relics: [...relics],
    names: [...names],
    canal,
    mill,
    grove,
    hearth,
    structures: [...structures.values()].filter((structure) => structure !== null),
    sitesRead: [...sitesRead],
    longColdsPassed,
  };
}

import { liveWorld } from "@/adapters/liveWorld";
import { useState, useSyncExternalStore } from "react";
import { DeerView } from "./DeerView";
import { ForestSession } from "./session";
import { useForestControls } from "./useForestControls";

export function ForestEdge() {
  const [session] = useState(() => {
    if (!liveWorld?.raw || liveWorld.form.kind !== "deer")
      throw new Error("Missing future deer visit");
    return new ForestSession();
  });
  useForestControls(session);
  useSyncExternalStore(session.subscribe, session.getSnapshot);
  return <DeerView session={session} />;
}

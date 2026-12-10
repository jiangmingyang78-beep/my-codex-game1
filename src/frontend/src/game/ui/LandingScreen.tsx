import { scopedSaveKey } from "@/core/saveMigration";
import balance from "@/data/balance.json";
import lore from "@/data/lore.json";
import {
  META_STORAGE_KEY,
  META_UNLOCK_DEFS,
  crossModeUnlocksFromMeta,
  parseMetaDocument,
  supportsMetaDocument,
} from "@/shared/metaUnlocks.js";
import { useEffect, useState } from "react";
import { SeasonsDiorama } from "./SeasonsDiorama";
import { TitleModeOptions } from "./TitleModeOptions";
import { TitleNotes, TitleShell } from "./TitleShell";

const noteBook: Record<string, { title: string; body: string }> =
  lore.campNotes;
const survivalUnlocks = META_UNLOCK_DEFS.filter(
  ({ targetMode }) => targetMode === "survival",
);

function readLandingProgress() {
  const { runKey, runBackupKey } = balance.storage;
  try {
    const hasSave =
      localStorage.getItem(scopedSaveKey(runKey)) !== null ||
      localStorage.getItem(scopedSaveKey(runBackupKey)) !== null;
    const meta = parseMetaDocument(localStorage.getItem(META_STORAGE_KEY));
    if (!meta || !supportsMetaDocument(meta))
      return { hasSave, unlockCount: 0, notes: [] };
    const unlocks = crossModeUnlocksFromMeta(meta);
    const noteIds: unknown[] = Array.isArray(meta.notes) ? meta.notes : [];
    const notes = [...new Set(noteIds)]
      .filter(
        (id): id is string =>
          typeof id === "string" && Object.hasOwn(noteBook, id),
      )
      .map((id) => ({ id, ...noteBook[id] }));
    return {
      hasSave,
      unlockCount: survivalUnlocks.filter(({ id }) => unlocks.has(id)).length,
      notes,
    };
  } catch {
    return { hasSave: false, unlockCount: 0, notes: [] };
  }
}

export function LandingScreen({
  open,
  pending,
}: { open: () => void; pending: boolean }) {
  const [{ hasSave, unlockCount, notes }, update] =
    useState(readLandingProgress);
  useEffect(() => {
    const refresh = () => update(readLandingProgress());
    window.addEventListener("storage", refresh);
    return () => window.removeEventListener("storage", refresh);
  }, []);
  return (
    <main className="relative h-dvh w-screen overflow-hidden bg-night">
      <div className="vignette pointer-events-none absolute inset-0" />
      <div className="scanlines pointer-events-none absolute inset-0 opacity-40" />
      <TitleShell
        tagline={lore.worldTagline}
        notes={<TitleNotes notes={notes} />}
      >
        <SeasonsDiorama />
        <TitleModeOptions
          hasSave={hasSave}
          crossModeUnlockCount={unlockCount}
          crossModeUnlockTotal={survivalUnlocks.length}
          onAdventure={open}
          pending={pending}
        />
        {!hasSave && (
          <p className="text-center text-xs text-muted-foreground">
            No saved game
          </p>
        )}
      </TitleShell>
    </main>
  );
}

import { getSystems } from "@/core";
import { clockLabel, phaseLabel } from "@/core/clock";
import { parseEnvelope, parseSnapshot } from "@/core/runArchive";
import { useId } from "react";
import { PixelButton } from "./PixelButton";

export interface PendingImport {
  name: string;
  json: string;
  savedAt: number | null;
  checkpoint: string | null;
}

export function previewAdventureImport(json: string): string | null {
  const envelope = parseEnvelope(json);
  if (!envelope.ok) return null;
  const systems = getSystems();
  const parsed = parseSnapshot(envelope, systems);
  if (!parsed.ok) return null;
  const { snapshot } = parsed;
  const { data } = systems;
  const region = data.regions.get(snapshot.regionId)?.name ?? snapshot.regionId;
  return `${region} · ${phaseLabel(snapshot.day, snapshot.phase)} · ${clockLabel(snapshot.elapsedSec, data.balance)} · Campfire Lv. ${snapshot.campLevel}`;
}

export function PortableSaveReview({
  pending,
  busy,
  onConfirm,
  onCancel,
}: {
  pending: PendingImport;
  busy: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const context = useId();
  const fileId = `${context}-file`;
  const impactId = `${context}-impact`;
  const checkpointId = `${context}-checkpoint`;
  const description = pending.checkpoint
    ? `${fileId} ${impactId} ${checkpointId}`
    : `${fileId} ${impactId}`;
  const replacing = pending.savedAt !== null;
  return (
    <div className="pixel-panel-flat space-y-2 px-3 py-2 text-xs">
      <p id={fileId} className="break-all font-bold text-frost">
        {pending.name}
      </p>
      {pending.checkpoint && (
        <p id={checkpointId}>Checkpoint in this file: {pending.checkpoint}</p>
      )}
      <p id={impactId}>
        {replacing
          ? "Replace the current Adventure save with this file?"
          : "Import this file into the Adventure save slot?"}
      </p>
      <div className="flex flex-wrap gap-2">
        <PixelButton
          aria-describedby={description}
          onClick={onConfirm}
          disabled={busy}
        >
          {replacing ? "Replace Save" : "Confirm Import"}
        </PixelButton>
        <PixelButton
          variant="ghost"
          data-import-cancel=""
          onClick={onCancel}
          disabled={busy}
        >
          Cancel
        </PixelButton>
      </div>
    </div>
  );
}

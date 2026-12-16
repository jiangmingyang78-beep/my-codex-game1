import { worldText as t } from "@/adapters/worldText";
import { saveChecksum } from "@/core/rleSaveCodec";
import { scopedSaveKey } from "@/core/saveMigration";
import { useEffect, useState } from "react";
import { PixelButton } from "./PixelButton";

function lastWorld() {
  try {
    const id = localStorage.getItem(scopedSaveKey("emberwood:v6:recent"));
    if (!id || !/^[a-f0-9]{32}$/.test(id)) return false;
    const scope = scopedSaveKey(`emberwood:v6:release:${id}`);
    const key = `${scope}:manifest`;
    const { data, checksum } = JSON.parse(localStorage.getItem(key) ?? "{}");
    if (
      data?.version !== 6 ||
      data.scope !== scope ||
      checksum !== saveChecksum([key, data])
    )
      return false;
    const pointer = data.shards?.[data.active];
    if (!pointer || pointer.rev !== data.rev) return false;
    const body = localStorage.getItem(
      `${scope}:${data.active}:${pointer.slot}`,
    );
    return body !== null && saveChecksum(body) === pointer.checksum;
  } catch {
    return false;
  }
}

export function TitleModeOptions({
  hasSave,
  crossModeUnlockCount,
  crossModeUnlockTotal,
  onAdventure,
  pending = false,
}: {
  hasSave: boolean;
  crossModeUnlockCount: number;
  crossModeUnlockTotal: number;
  onAdventure?: () => void;
  pending?: boolean;
}) {
  const [resume, setResume] = useState(lastWorld);
  useEffect(() => {
    const refresh = () => setResume(lastWorld());
    window.addEventListener("storage", refresh);
    window.addEventListener("pageshow", refresh);
    return () => {
      window.removeEventListener("storage", refresh);
      window.removeEventListener("pageshow", refresh);
    };
  }, []);
  return (
    <>
      <div className="grid grid-cols-2 gap-2">
        <PixelButton
          data-ocid="title.new_world_button"
          className="col-span-2 py-3 text-base"
          disabled={pending}
          onClick={() => location.assign("./?launch=new_world")}
        >
          {t.newWorld}
        </PixelButton>
        <PixelButton
          data-ocid="title.continue_world_button"
          variant="ghost"
          className="disabled:opacity-50"
          disabled={pending || !resume}
          onClick={() => location.assign("./?launch=continue")}
        >
          {t.continue}
        </PixelButton>
        <PixelButton
          data-ocid="title.eternal_button"
          variant="ghost"
          disabled={pending}
          onClick={() => location.assign("./?launch=eternal")}
        >
          {t.eternal}
        </PixelButton>
      </div>
      <div className="flex flex-wrap justify-center gap-x-4 gap-y-2 text-xs text-frost underline underline-offset-4">
        <a href="./?worlds=recover">{t.recover}</a>
        {onAdventure ? (
          <button
            type="button"
            data-ocid="title.adventure_button"
            onClick={onAdventure}
          >
            {t.adventure}
            {hasSave ? " •" : ""}
          </button>
        ) : (
          <a href="#adventure" data-ocid="title.adventure_button">
            {pending ? t.loading : t.adventure}
            {hasSave ? " •" : ""}
          </a>
        )}
        <a data-ocid="title.survival_button" href="./survival.html">
          {t.survival}
          <span className="sr-only">
            {" "}
            · {t.unlocks} {crossModeUnlockCount}/{crossModeUnlockTotal}
          </span>
        </a>
        <a href="./forest-edge.html">{t.forest}</a>
      </div>
      <p className="text-center text-xs text-muted-foreground">
        {resume ? t.resume : t.start}
      </p>
    </>
  );
}

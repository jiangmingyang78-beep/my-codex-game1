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
  pending = false,
}: {
  hasSave: boolean;
  crossModeUnlockCount: number;
  crossModeUnlockTotal: number;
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
      <div
        data-ocid="title.actions"
        className="mx-auto grid w-full max-w-sm grid-cols-1 gap-2"
      >
        <PixelButton
          data-ocid="title.new_world_button"
          aria-describedby="world-start-description"
          className="py-3 text-base"
          disabled={pending}
          onClick={() => location.assign("./?launch=new_world")}
        >
          {t.newGame}
        </PixelButton>
        <PixelButton
          data-ocid="title.continue_world_button"
          aria-describedby="world-continue-description"
          variant="ghost"
          className="py-3 text-base disabled:opacity-50"
          disabled={pending || !resume}
          onClick={() => location.assign("./?launch=continue")}
        >
          {t.resumeGame}
        </PixelButton>
        <PixelButton
          data-ocid="title.eternal_button"
          variant="ghost"
          className="py-3 text-base"
          disabled={pending}
          onClick={() => location.assign("./?launch=eternal")}
        >
          {t.eternal}
        </PixelButton>
      </div>
      <div className="flex flex-wrap justify-center gap-x-4 gap-y-2 text-xs text-frost underline underline-offset-4">
        <a href="./forest-edge.html">Explore · Tidal</a>
        <a href="./?worlds=recover">{t.recover}</a>
        <a
          href="#adventure"
          data-ocid="title.manage_saves"
          aria-describedby="world-unlocks"
        >
          {pending ? t.loading : t.manage}
          {hasSave ? " •" : ""}
        </a>
        <span className="sr-only" data-ocid="title.unlocks" id="world-unlocks">
          {t.unlocks} {crossModeUnlockCount}/{crossModeUnlockTotal}
        </span>
      </div>
      <p
        id="world-start-description"
        className={
          resume ? "sr-only" : "text-center text-xs text-muted-foreground"
        }
      >
        {t.start}
      </p>
      <p
        id="world-continue-description"
        className={
          resume ? "text-center text-xs text-muted-foreground" : "sr-only"
        }
      >
        {t.resume}
      </p>
    </>
  );
}

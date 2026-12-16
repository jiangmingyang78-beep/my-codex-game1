import { scopedSaveKey } from "@/core/saveMigration";
import type { Form } from "@/timeline/types";
import { namespace } from "./storage/manifest";
import { worldText as t } from "./worldText";

export const environment = "release";
export const recent = scopedSaveKey("emberwood:v6:recent");
const validId = /^[a-f0-9]{32}$/;
export function worldKey(id: string) {
  if (!validId.test(id)) throw new Error("invalid world");
  return namespace(id, environment);
}
function panel(full: boolean) {
  document.querySelector("[data-world-menu]")?.remove();
  const bar = document.createElement("nav");
  bar.dataset.worldMenu = "";
  bar.setAttribute("aria-label", t.worlds);
  bar.style.cssText = `position:fixed;z-index:2147483646;display:flex;align-items:center;gap:6px;padding:6px;background:#101c26ee;color:#ffdfa6;font:14px system-ui;pointer-events:auto;${
    full
      ? "inset:0;justify-content:center;flex-direction:column;overflow:auto"
      : "bottom:0;left:50%;transform:translateX(-50%);max-width:100%;flex-wrap:wrap;justify-content:center"
  }`;
  document.body.append(bar);
  return bar;
}
function action(bar: HTMLElement, text: string, click: () => void) {
  const button = document.createElement("button");
  button.type = "button";
  button.style.cssText =
    "background:#20313a;border:1px solid #9f8761;color:inherit;font:inherit;padding:6px 10px;cursor:pointer";
  button.textContent = text;
  button.onclick = click;
  bar.append(button);
  return button;
}
function recover(bar: HTMLElement, id: string) {
  const prefix = `${worldKey(id)}:`;
  action(bar, t.download, () => {
    const entries = Object.fromEntries(
      Object.keys(localStorage)
        .filter((k) => k.startsWith(prefix))
        .map((k) => [k, localStorage.getItem(k)]),
    );
    const a = document.createElement("a");
    a.download = `emberwood-${id}.json`;
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(entries)], { type: "application/json" }),
    );
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
}
export function failure(error: unknown, id?: string | null) {
  console.warn("World launch", error);
  const bar = panel(true);
  bar.append(t.failed);
  if (id && validId.test(id)) {
    recover(bar, id);
    action(bar, t.retry, () =>
      location.replace(`./?launch=continue&worldId=${id}`),
    );
  }
  action(bar, t.recover, () => location.assign("./?worlds=recover"));
  action(bar, t.back, () => location.assign("./"));
}
export function worldMenu(canOpen: (id: string) => boolean) {
  const bar = panel(true);
  action(bar, t.newWorld, () => location.assign("./?launch=new_world"));
  const resume = action(bar, t.continue, () =>
    location.assign("./?launch=continue"),
  );
  resume.disabled = true;
  resume.style.opacity = "0.5";
  try {
    const id = localStorage.getItem(recent);
    if (id && canOpen(id)) {
      resume.disabled = false;
      resume.style.opacity = "1";
    } else bar.append(id ? t.failed : t.empty);
    const details = document.createElement("details");
    const summary = document.createElement("summary");
    summary.textContent = t.recover;
    details.append(summary);
    details.open =
      !!(id && resume.disabled) || location.search.includes("recover");
    if (id && validId.test(id) && resume.disabled) recover(details, id);
    for (const key of Object.keys(localStorage)) {
      const other = key.split(":").at(-2);
      if (
        !other ||
        !validId.test(other) ||
        key !== `${worldKey(other)}:manifest` ||
        other === id ||
        !canOpen(other)
      )
        continue;
      action(details, `${t.continue} · ${other.slice(0, 8)}`, () =>
        location.assign(`./?launch=continue&worldId=${other}`),
      );
    }
    bar.append(details);
  } catch (error) {
    console.warn("World catalog", error);
    bar.append(t.failed);
  }
  action(bar, t.back, () => location.assign("./"));
}

type Hero = Extract<Form, { era: "past" }>["heroId"];
export function controls(
  form: Form,
  heroes: { id: Hero; name: string }[],
  travel: (target: Form) => void,
) {
  const bar = panel(false);
  const stop = (event: Event) => event.stopPropagation();
  for (const type of ["keydown", "pointerdown", "pointerup", "click"])
    bar.addEventListener(type, stop);
  if (form.era === "present") {
    const select = document.createElement("select");
    select.setAttribute("aria-label", t.choose);
    select.style.cssText =
      "background:#20313a;color:inherit;font:inherit;padding:6px";
    for (const hero of heroes) select.add(new Option(hero.name, hero.id));
    bar.append(select);
    action(bar, t.past, () =>
      travel({
        era: "past",
        kind: "hero",
        heroId: heroes[select.selectedIndex].id,
      }),
    );
    action(bar, t.future, () => travel({ era: "future", kind: "deer" }));
  } else
    action(bar, t.present, () => travel({ era: "present", kind: "survivor" }));
}

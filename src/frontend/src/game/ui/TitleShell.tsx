import type { ReactNode } from "react";
import { version } from "../../../package.json";

const controls = [
  ["WASD / arrow keys", "Move"],
  ["E", "Interact / gather"],
  ["Space", "Attack"],
  ["Shift", "Snow Dash"],
  ["F / G", "Torch flare / dim (Adventure)"],
  ["1–9", "Use quick slot"],
  ["Esc", "Pause"],
];

export function TitleShell({
  tagline,
  children,
  notes,
}: {
  tagline: string;
  children: ReactNode;
  notes?: ReactNode;
}) {
  return (
    <div className="pointer-events-auto absolute inset-0 overflow-y-auto bg-night/40 px-3">
      <div className="mx-auto flex min-h-full max-w-2xl flex-col justify-center gap-4 py-4">
        <header className="text-center">
          <p className="font-pixel text-xs tracking-[4px] text-frost text-pixel-shadow">
            {tagline} · v{version}
          </p>
          <h1 className="font-pixel mt-2 text-2xl font-bold text-ember-glow sm:text-3xl">
            Emberwood: Last Torch
          </h1>
        </header>
        <div className="pixel-panel pointer-events-auto flex flex-col gap-3 p-3 sm:p-5">
          {children}
        </div>
        <dl className="pixel-panel-flat flex flex-wrap justify-center gap-x-4 gap-y-1 px-3 py-2 text-xs">
          {controls.map(([key, action]) => (
            <div key={key} className="flex gap-1">
              <dt className="font-pixel text-ember">{key}</dt>
              <dd className="text-foreground">{action}</dd>
            </div>
          ))}
        </dl>
        {notes}
      </div>
    </div>
  );
}

export function TitleNotes({
  notes,
}: { notes: { id: string; title: string; body: string }[] }) {
  if (!notes.length) return null;
  return (
    <div className="pixel-panel-flat pointer-events-auto px-3 py-2 text-xs">
      {notes.map((note) => (
        <details key={note.id} className="py-1">
          <summary className="cursor-pointer font-pixel text-frost">
            {note.title}
          </summary>
          <p className="mt-1 text-foreground">{note.body}</p>
        </details>
      ))}
    </div>
  );
}

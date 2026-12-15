import {
  type PropsWithChildren,
  createContext,
  useContext,
  useState,
} from "react";

type Disclosures = Readonly<Record<string, boolean>>;
const JournalDisclosures = createContext<{
  expanded: Disclosures;
  setExpanded: (section: string, open: boolean) => void;
} | null>(null);

/** Keep disclosure state for the playable run, not for the pause dialog's lifetime. */
export function JournalDisclosureScope({ children }: PropsWithChildren) {
  const [expanded, update] = useState<Disclosures>({});
  return (
    <JournalDisclosures.Provider
      value={{
        expanded,
        setExpanded: (section, open) =>
          update((previous) =>
            Boolean(previous[section]) === open
              ? previous
              : { ...previous, [section]: open },
          ),
      }}
    >
      {children}
    </JournalDisclosures.Provider>
  );
}

export function JournalSection({
  section,
  className,
  children,
}: PropsWithChildren<{ section: string; className?: string }>) {
  const memory = useContext(JournalDisclosures);
  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: the native summary turns keyboard and pointer activation into click.
    <details
      className={className}
      open={memory?.expanded[section]}
      onClick={(event) => {
        if (
          !memory ||
          event.defaultPrevented ||
          !(event.target instanceof Element)
        )
          return;
        const summary = event.target.closest("summary");
        if (!summary || summary !== event.currentTarget.firstElementChild)
          return;
        // Record activation before dismissal can unmount the native details.
        event.preventDefault();
        memory.setExpanded(section, !event.currentTarget.open);
      }}
      onToggle={(event) => {
        if (event.target === event.currentTarget) {
          memory?.setExpanded(section, event.currentTarget.open);
        }
      }}
    >
      {children}
    </details>
  );
}

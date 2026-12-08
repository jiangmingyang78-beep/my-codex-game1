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
    <details
      className={className}
      open={memory?.expanded[section]}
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

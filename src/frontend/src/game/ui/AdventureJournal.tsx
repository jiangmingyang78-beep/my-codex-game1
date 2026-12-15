import { JournalSection } from "./journalDisclosures";
import { useUi } from "./store";

const summaryClass =
  "cursor-pointer py-2 font-semibold text-frost [@media(pointer:coarse)]:min-h-11";

export function AdventureJournal() {
  const journal = useUi((s) => s.journal);
  if (!journal) return null;
  const { milestones } = journal.progress;
  const completed = milestones.reduce(
    (sum, step) => sum + Number(step.done),
    0,
  );
  return (
    <div className="pixel-panel-flat space-y-1 px-3 text-xs">
      <JournalSection section="inventory">
        <summary className={summaryClass}>Inventory</summary>
        {journal.inventory.length === 0 && (
          <p className="pb-2">Nothing carried yet.</p>
        )}
        {journal.inventory.length > 0 && (
          <p className="pb-2 text-muted-foreground">
            Stack limits are per item.
          </p>
        )}
        {journal.inventory.map((group) => (
          <section key={group.name} className="pb-2">
            <h3 className="font-semibold text-ember">{group.name}</h3>
            <dl className="grid grid-cols-[1fr_auto] gap-x-2">
              {group.items.map((item) => (
                <div key={item.id} className="contents">
                  <dt>{item.name}</dt>
                  <dd className="tabular-nums">
                    <span>{item.count}</span> / {item.maxStack}
                    {item.count >= item.maxStack && (
                      <span className="text-warning"> · Full</span>
                    )}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </JournalSection>
      <JournalSection section="region">
        <summary className={summaryClass}>Current region</summary>
        <h3 className="font-semibold text-ember">{journal.location.name}</h3>
        <p className="pb-2">{journal.location.description}</p>
        {journal.location.hazard && (
          <p className="pb-2 text-warning">{journal.location.hazard}</p>
        )}
      </JournalSection>
      <JournalSection section="milestones">
        <summary className={summaryClass}>Adventure milestones</summary>
        <p className="pb-2">{journal.progress.current}</p>
        <p className="pb-2 text-muted-foreground">
          {completed} of {milestones.length} milestones complete.
        </p>
        <ul className="space-y-1 pb-2">
          {milestones.map((step) => (
            <li
              key={step.label}
              className={step.done ? "text-success" : "text-foreground"}
            >
              {step.done ? "Done" : "To do"}: {step.label}
            </li>
          ))}
        </ul>
      </JournalSection>
      <JournalSection section="notes">
        <summary className={summaryClass}>
          Camp notes ({journal.notes.length})
        </summary>
        {journal.notes.length === 0 && (
          <p className="pb-2">
            Recover an Ember Seal to unlock a camp note. Notes carry across
            Adventure runs.
          </p>
        )}
        {journal.notes.map((note) => (
          <JournalSection
            key={note.id}
            section={`note:${note.id}`}
            className="pb-2"
          >
            <summary className={summaryClass}>{note.title}</summary>
            <p>{note.body}</p>
          </JournalSection>
        ))}
      </JournalSection>
    </div>
  );
}

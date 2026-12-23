import bank from "@/data/traceGraph/bank.json";
import camp from "@/data/traceGraph/camp.json";
import cellar from "@/data/traceGraph/cellar.json";
import type { traceSnapshot } from "@/timeline/projections/traceGraph";

type Snapshot = ReturnType<typeof traceSnapshot>;
export type Fact = Snapshot["facts"][keyof Snapshot["facts"]];
type Text = { en: string; zh: string };

// Keep JSON property reads inside the disabled panel's call path.
export function traceRules() {
  return { ...cellar.rules, ...camp.rules, ...bank.rules };
}

export function traceHints(
  snapshot: Snapshot,
  lang: keyof Text,
  index: number,
  selected?: Fact,
) {
  const f = snapshot.facts;
  const t = (en: string, zh: string) => (lang === "zh" ? zh : en);
  if (selected) {
    const rule = traceRules()[selected.id];
    if ("hint" in rule) return [rule.hint[lang]];
    if (selected === f.dry)
      return [
        t(
          "Channel conditions are inferred from the visit record.",
          "渠况根据出行时的记录推算。",
        ),
      ];
  }
  const levels = [
    [
      t("Old cellar", "旧地窖"),
      t("Past · Look for the sluice plans.", "过去 · 寻找水闸图纸。"),
    ],
    [
      t("Camp", "营地"),
      t(
        "Present · Check the canal plans and the work site.",
        "现在 · 核对水渠图纸与施工位置。",
      ),
    ],
    [
      t("East bank", "东岸"),
      t(
        "Future · Approach the bank in deer form.",
        "未来 · 以鹿形态走近东岸。",
      ),
    ],
  ][index];
  if (index === 1 && f.canRepair.available)
    levels.push(
      t("Return to camp controls to complete the repair.", "在营地选择修渠。"),
    );
  return levels;
}

export function traceDetails(snapshot: Snapshot, lang: keyof Text) {
  const f = snapshot.facts;
  const container = document.createElement("section");
  container.className = "trace-details";
  const title = document.createElement("h3");
  const choices = document.createElement("div");
  const detail = document.createElement("ul");
  detail.setAttribute("aria-live", "polite");
  const hint = document.createElement("p");
  hint.setAttribute("aria-live", "polite");
  const more = document.createElement("button");
  more.type = "button";
  const t = (en: string, zh: string) => (lang === "zh" ? zh : en);
  const heading = document.createElement("div");
  heading.className = "trace-heading";
  heading.append(title, more);
  container.append(heading, hint, choices, detail);
  const groups: [Fact, string, string][][] = [
    [
      [f.plans, "Canal plans", "水渠图纸"],
      [f.pastFlow, "Winter releases", "冬季放水"],
    ],
    [
      [f.leyline, "Seismoscope", "地动仪"],
      [f.canRepair, "Canal works", "修渠条件"],
      [f.repair, "Repair record", "修缮记录"],
    ],
    [
      [f.visit, "Bank visit", "东岸出行"],
      [f.dry, "Dry channel", "干渠"],
      [f.deer, "Deer tracks", "鹿迹"],
    ],
  ];
  function show(lines: string[]) {
    detail.replaceChildren(
      ...lines.map((text) => {
        const item = document.createElement("li");
        item.textContent = text;
        return item;
      }),
    );
  }
  function describe(fact: Fact) {
    if (fact.kind === "actionable") {
      if (f.repair.status === "recorded")
        return t("The canal has already been repaired.", "水渠已修缮。");
      return fact.available
        ? t("You can repair the canal from here.", "在这里可以修缮水渠。")
        : t("No repair is available here right now.", "此处暂时无法修渠。");
    }
    if (fact.status === "unknown") return t("No entry yet.", "暂无记录。");
    const record = `${t("Record", "记录")} #${fact.evidenceSeq}`;
    if (fact.id === f.dry.id)
      return (
        record +
        t(
          " · Reconstructed channel state at that time — dry.",
          " · 按当时记录推算，水渠干涸。",
        )
      );
    if (fact.id === f.visit.id) {
      const channel = f.visit.channel;
      return (
        record +
        t(
          " · Canal observation logged. Position and deer tracks unconfirmed.",
          " · 记有一次水渠观察，位置与鹿迹未确认。",
        ) +
        (channel ? ` ${bank[channel][lang]}` : "")
      );
    }
    const note =
      fact.id === f.plans.id
        ? t("Canal plans collected.", "已取得水渠图纸。")
        : t("Canal repair logged.", "已登记水渠修缮。");
    return `${record} · ${note}`;
  }
  function statusOf(fact: Fact) {
    return fact.kind === "actionable"
      ? fact.available
        ? t("Available", "可行动")
        : t("Unavailable", "不可行动")
      : fact.status === "recorded"
        ? t("Logged", "有记录")
        : fact.status === "reconstructed"
          ? t("Inferred", "推算")
          : t("Unknown", "未知");
  }
  let current: Fact = f.plans;
  let explicit = false;
  function select(index: number, selected?: Fact) {
    explicit = !!selected;
    current = selected ?? [f.plans, f.canRepair, f.visit][index];
    const node = snapshot.nodes[index];
    title.textContent = node.title[lang];
    show(
      selected ? [describe(selected)] : node.notes.map((note) => note[lang]),
    );
    choices.replaceChildren();
    for (const [fact, en, zh] of groups[index]) {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.fact = fact.id;
      if (fact.kind === "observed" && fact.status === "recorded")
        button.dataset.kind = "recorded";
      button.setAttribute("aria-pressed", String(selected === fact));
      button.textContent = t(en, zh);
      const state = document.createElement("span");
      state.textContent = statusOf(fact);
      button.append(state);
      button.onclick = () => {
        explicit = true;
        current = fact;
        resetHint(index, fact);
        for (const other of choices.children)
          other.setAttribute("aria-pressed", String(other === button));
        show([describe(fact)]);
      };
      choices.append(button);
    }
    resetHint(index, selected);
  }
  function resetHint(index: number, selected?: Fact) {
    const levels = traceHints(snapshot, lang, index, selected);
    let level = 0;
    hint.textContent = "";
    more.textContent = t("Show a hint", "查看提示");
    more.onclick = () => {
      hint.textContent = levels[level] ?? "";
      level = (level + 1) % (levels.length + 1);
      more.textContent =
        level === 0
          ? t("Show a hint", "查看提示")
          : level === levels.length
            ? t("Hide hint", "收起提示")
            : t("Next hint", "下条提示");
    };
  }
  function moveHints(target?: HTMLElement) {
    if (target) target.append(more, hint);
    else {
      heading.append(more);
      heading.after(hint);
    }
  }
  return {
    container,
    select,
    groups,
    statusOf,
    describe,
    moveHints,
    current: () => current,
    isActive: (fact: Fact) => explicit && current === fact,
  };
}

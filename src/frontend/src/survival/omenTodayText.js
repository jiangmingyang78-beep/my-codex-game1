import rules from "../data/omenRules.json";
import { getWeatherDef } from "../systems/survival/weatherSystem.ts";

const en = {
  title: "Today's omen",
  free: "Free reading · No offerings needed",
  now: "Now",
  held: "Ink is holding the sky clear",
  tomorrow: "Tomorrow’s scheduled hazard",
  none: "None scheduled. Clear skies are not guaranteed.",
  ready: "Gather berries at the camp bush",
  done: "Camp berries complete for now. Check again after regrowth.",
  away: "Return to camp to check the berry trail.",
  blocked: "No open trail to a ripe bush inside camp. Check your gates.",
  awake: "Waking instruments",
};
const zh = {
  title: "今日占验",
  free: "免费查看 · 无需祭品",
  now: "当前天气",
  held: "墨术正在维持晴空",
  tomorrow: "明日预定灾候",
  none: "无预定灾候，仍可能出现其他天气，并非必然晴天。",
  ready: "可采集营地浆果",
  done: "营地浆果已采完，待再生后再来。",
  away: "回到营地查看浆果路线。",
  blocked: "营地内暂无通往成熟浆果的路径，请检查栅门。",
  awake: "已醒四仪",
};
const instruments = {
  LeyLine: "地动仪",
  CloudQi: "铜风乌",
  Celestial: "日晷",
  Starlight: "浑天仪",
};
const skies = {
  clear: "晴冷微风",
  light_snow: "小雪",
  blizzard: "暴风雪",
  freezing_fog: "黑雾",
  ember_rain: "灰烬雨夹雪",
  heavy_rain: "冻原暴雨",
  dry_thunder: "干雷暴",
};
const hazards = { blizzard: "寒潮", dry_thunder: "雷暴" };

export function omenCopy(language) {
  const chinese = language?.startsWith("zh");
  const t = chinese ? zh : en;
  return {
    title: t.title,
    paint(node, { day, weatherId, clearing, hazard, trail, active }) {
      const weather =
        (chinese && skies[weatherId]) || getWeatherDef(weatherId).name;
      const front = hazard
        ? (chinese && hazards[hazard.weatherId]) || hazard.name
        : t.none;
      node("h3", t.title);
      node("p", t.free);
      node("p", `${t.now} · ${weather}${clearing ? ` · ${t.held}` : ""}`);
      node("p", `${t.tomorrow} (${day + 1}) · ${front}`);
      node(
        "p",
        t[trail.status] +
          (trail.status === "ready" ? ` (${trail.x}, ${trail.y})` : ""),
      );
      if (active.length)
        node(
          "p",
          `${t.awake} · ${active
            .map((id) => (chinese && instruments[id]) || rules.domains[id].name)
            .join(" / ")}`,
        );
    },
  };
}

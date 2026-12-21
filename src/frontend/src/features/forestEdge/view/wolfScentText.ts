import { traces } from "@/data/forms/wolf.json";

export const wolfScentText = {
  en: {
    title: "Forest Edge · Wolf",
    legend:
      "Dots mark deer scent, paired bars mark human scent, and slashes mark wolf scent. Shading deepens with repeated tracks. The outline follows wolf territory.",
    past: `Past · ${traces.past.en}`,
    future: `Future · ${traces.future.en}`,
  },
  zh: {
    title: "林缘 · 狼",
    legend:
      "圆点表示鹿的气味，双横纹表示人的气味，斜纹表示狼的气味。足迹重叠处底色更浓。轮廓线勾勒狼群领地。",
    past: `过去 · ${traces.past.zh}`,
    future: `未来 · ${traces.future.zh}`,
  },
};

import bird from "@/data/forms/bird.json";

export const canopyText = {
  en: {
    title: "Flight over the valley",
    perched: "Perched",
    low: "Low flight",
    high: "High flight",
    ridge: "Ridge",
    grove: "Grove",
    edge: "Woodland edge",
    valley: "Valley",
    past: bird.traces.past.en,
    future: bird.traces.future.en,
    openValley:
      "The migrating flock flies straight from the ridge to the valley. The eastern beacon and a stone ring around the roots are visible in the distance.",
    wind: "The lean of the grass is a clue to wind direction. There is no wind reading.",
  },
  zh: {
    title: "山谷上空的鸟群",
    perched: "栖停",
    low: "低飞",
    high: "高飞",
    ridge: "山脊",
    grove: "林间",
    edge: "林缘",
    valley: "山谷",
    past: bird.traces.past.zh,
    future: bird.traces.future.zh,
    openValley: "迁徙的鸟群从山脊直飞山谷。远处可见东端灯塔和围着树根的石圈。",
    wind: "草叶倾斜的方向是观察风向的线索，这里没有风向读数。",
  },
};

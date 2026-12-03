export function createShowcaseEnvironment(
  button: (label: string, action: () => void) => HTMLButtonElement,
) {
  const d = {
    enabled: false,
    speed: 1,
    day: 0.5,
    rain: false,
    cold: false,
    sanity: 100,
    fire: true,
    storm: false,
  };

  function toggle(title: string, key: "fire" | "rain" | "storm" | "cold") {
    const control = button(title, () => {
      d.enabled = true;
      d[key] = !d[key];
      control.setAttribute("aria-pressed", String(d[key]));
    });
    control.setAttribute("aria-pressed", String(d[key]));
  }

  button("Day cycle ×60", () => {
    d.enabled = true;
    d.speed = d.speed === 60 ? 1 : 60;
  });
  toggle("Campfire", "fire");
  toggle("Rain", "rain");
  toggle("Thunderstorm", "storm");
  toggle("Cold", "cold");
  button("Sanity 100/59/29/14", () => {
    d.enabled = true;
    d.sanity = ({ 100: 59, 59: 29, 29: 14, 14: 100 } as Record<number, number>)[
      d.sanity
    ];
  });
  return d;
}

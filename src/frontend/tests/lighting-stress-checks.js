function bindingIssues(bindings, normalSlot) {
  const issues = [];
  if (bindings.darkness !== 0.8) issues.push(`Unexpected darkness ${bindings.darkness}`);
  if (bindings.layers.length !== 4) issues.push(`Expected four terrain layers, got ${bindings.layers.length}`);
  for (const { name, pipeline, normal } of bindings.layers) {
    if (pipeline !== "Light2D" || !normal) issues.push(`${name}: missing Light2D or GPU normal`);
  }
  if (bindings.heroes.length !== 5) issues.push(`Expected five heroes, got ${bindings.heroes.length}`);
  for (const hero of bindings.heroes) {
    if (hero.pipeline !== "HeroLight2D" || hero.normals !== 2 || hero.normalSlot !== normalSlot || !hero.aligned) {
      issues.push(`${hero.id}: incorrect lighting binding or emissive alignment`);
    }
  }
  return issues;
}

export function visualIssues(visual) {
  if (!visual.sides) return ["WebGL lighting unavailable"];
  const issues = [];
  if (visual.sides.length !== 2) issues.push("Expected results for both facing directions");
  for (const { facing, bindings, response, glErrors } of visual.sides) {
    const side = facing < 0 ? "Left" : "Right";
    const checks = bindingIssues(bindings, Number(facing < 0));
    if (response.length !== 9) checks.push(`Expected nine pixel groups, got ${response.length}`);
    for (const { name, changed } of response) {
      if (changed <= 5) checks.push(`${name}: only ${changed} pixels responded to the light`);
    }
    issues.push(...checks.concat(glErrors).map((message) => `${side}: ${message}`));
  }
  return issues;
}

export function timingIssues(trial) {
  const issues = bindingIssues(trial.bindings, 0);
  const { first, last, expected } = trial.population;
  if (first !== expected || last !== expected) issues.push(`Enemy population ${first} → ${last}, expected ${expected}`);
  const expectedChanges = trial.workload === "terrain" || trial.workload === "combined" ? 6300 : 0;
  if (trial.terrainEvents !== expectedChanges) issues.push(`Got ${trial.terrainEvents} terrain changes, expected ${expectedChanges}`);
  return issues.concat(trial.anomalies);
}

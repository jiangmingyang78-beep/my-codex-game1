// Build-only policy for the four F0-B domains. Never scan source or arbitrary prose.
const token = value => typeof value === "string"
  ? value.normalize("NFKC").toLowerCase().replace(/[\s_.:-]+/gu, "") : "";
const words = list => new Set(list.trim().split(/\s+/));
const record = x => x !== null && typeof x === "object" && !Array.isArray(x);
const active = x => x != null && x !== false && x !== 0 && x !== "";
const text = x => typeof x === "string" && x.trim().length > 0;
const declared = x => text(x) || (Array.isArray(x) && x.length > 0 && x.every(text));
const tags = words(`
  kind type op operator action event trigger mode predicate fact field stat metric counter
  variable target state status effect outcome result cause source operation attribute
  property alias variablename
`);
const scoreSuffix = "(?:score|points?|meter|level|value|rating|rank|count|total|progress|xp)";
const score = new RegExp("^(?:player|hidden|global|total)?" +
  "(?:karma|morality|moral|goodness|good|evil|alignment|virtue|sin|ethics|ecology|ecological|repair|restoration)" +
  scoreSuffix + "?$");
const neutral = words("good moral ecology ecological repair restoration");
const moral = key => !neutral.has(key) && (score.test(key) || /^(?:道德分|善恶值|生态分|修复值)$/.test(key));
const scoreKinds = words("score counter stat metric meter increment addpoints setstat addstat");
const writes = words("add increment set update modify grant change");
const layoutValues = words("center left right start end top bottom justify stretch baseline");
const scoreProperty = new RegExp("^" + scoreSuffix + "$");
function scorePath(value) {
  if (!text(value)) return false;
  const parts = value.normalize("NFKC").split(/[./]/).map(token);
  const leaf = parts.at(-1);
  return moral(token(value)) || moral(leaf) ||
    (parts.length > 1 && scoreProperty.test(leaf) && moral(parts.at(-2) + leaf));
}

const completion = words(`
  completion completewhen endwhen endingrule winrule victoryrule completioncondition
  completionconditions completeif wincondition winconditions winwhen victorycondition
  victoryconditions victorywhen endcondition stageclear stagecomplete stagecompletion
  endingcondition endingconditions endingwhen victoryif winif passwhen passcondition
  clearwhen clearcondition unlockending stageclearcondition successcondition completionrule
`);
// Only a local outcome can end in combat alone. Story fields always keep C2.
const localKinds = words("encounter dungeonrun challenge minigame sidequest combat");
const localKeys = words(`
  completion completioncondition completionconditions completionrule completewhen completeif
  winrule wincondition winconditions winwhen winif win victory victorycondition victoryconditions
  victoryrule victorywhen victoryif passwhen passcondition clearwhen clearcondition successcondition
`);
const goals = words("ending endings stage stages finale victory maingoal stagegoal win");
const combat = words("kill kills killcount defeat defeated bossdead bossdefeated defeatboss");
const conditions = words(`
  condition conditions requires requirements criteria when if rule rules conditiontree
  children operands args predicates
`);
const all = words("all and allof every");
const any = words("any or anyof either");
const positive = words(`
  understand understanding understood learn learned discover discovered know knowledge
  knowledgediscovered pastknowledgediscovered observe observed decode decoded repair
  repaired restore restored restorationcomplete repaircompleted knowledgediscovery
  canalrepaired repaircanal repairsluice alignstarring starringaligned
`);
const predicates = words("kind type op operator action event predicate fact condition mode");
const negative = words("not none noneof unless");
const disabled = words("false neq ne notequal notequals absent");
const triggers = words("condition conditions when if trigger on state");
const types = node => Object.entries(node)
  .filter(([key]) => tags.has(token(key))).map(([, value]) => token(value)).filter(Boolean);

const predicateNames = node => Object.entries(node)
  .filter(([key]) => predicates.has(token(key))).map(([, v]) => token(v));
function negates(node, names) {
  return node.negated || node.not === true || node.value === false || node.equals === false ||
    names.some(x => negative.has(x) || disabled.has(x));
}
function compulsory(node, names) {
  return !negates(node, names) && node.required !== false && node.optional !== true &&
    node.enabled !== false && node.disabled !== true && node.value !== 0 && node.equals !== 0 &&
    !record(node.not) && !Array.isArray(node.not) &&
    !(names.some(x => combat.has(x)) && names.some(x => positive.has(x)));
}

// A conjunction needs one compulsory witness. Every alternative needs its own.
// Unknown or negated predicates cannot prove a positive repair/understanding.
function requiresWitness(node) {
  if (Array.isArray(node)) return node.some(requiresWitness);
  if (!record(node)) return positive.has(token(node));
  const names = predicateNames(node);
  if (!compulsory(node, names)) return false;
  const alternatives = names.some(x => any.has(x));
  if (names.some(x => positive.has(x)) && !alternatives &&
      !names.some(x => combat.has(x)) && !Object.keys(node).some(k => any.has(token(k)))) return true;
  return Object.entries(node).some(([field, value]) => {
    const key = token(field);
    if (positive.has(key)) {
      if (!record(value)) return value === true || (text(value) && !disabled.has(token(value)));
      const inner = predicateNames(value);
      return compulsory(value, inner) && !inner.some(x => combat.has(x) || any.has(x)) &&
        (text(value.id) || text(value.target) || value.value === true);
    }
    if (any.has(key) || (alternatives && conditions.has(key)))
      return Array.isArray(value) && value.length > 0 && value.every(requiresWitness);
    return (all.has(key) || conditions.has(key)) && requiresWitness(value);
  });
}

const degraded = words(`
  degrade degraded degradation ecologicaldegradation ondegrade ondegraded ondegradation
  degradedstate ecologicaldecline decline barren
`);
const terminal = words(`
  instantdeath dieinstantly instakill killplayer forcedfail forcedfailure forcefail
  forcefailure forcedloss gameover
`);
const animals = words("animal animals wildlife animalform");
const animalReferences = words("observation reference filter");
const animalKinds = words("bird wolf deer animal wildlife animalform");
const attacks = words(`
  attackkey attackinputs damageoutput damagedone attack attacks attackinput canattack attackdamage
  dealdamage damage damagedealt inflictdamage damageinput
`);
const felling = words(`
  fell presentfell felling treefelling felltree logging harvesttree cuttree chopwood
  deforestation
`);
const canal = words("repaircanal canalrepair repairsluice sluicerepair restorecanal canalrepaired");
const effectFields = words(`
  effect outcome result input action then consequence penalty effects actions penalties
  consequences outcomes inputs commands
`);
const copy = words(`
  title label description text message tooltip narrative narration dialogue dialog caption
  prompt playertext uitext lore hint
`);
const traceCopy = words("plans rumor repair fell available visit wet dry");
const evaluation = /\b(?:good\s+job|bad\s+choice|you\s+should|greedy|foolish|wise|guilty|because|therefore)\b|做得好|你应该|罪|拯救者|破坏者|所以|因此/iu;

// Resolve each event against its own payload. Record IDs and references are not actions.
const causeFields = words("action event kind type trigger when cause operation");
function collectCauses(node, causes) {
  for (const [field, value] of Object.entries(node)) {
    const key = token(field);
    if (!causeFields.has(key)) continue;
    if (record(value)) {
      collectCauses(value, causes);
      continue;
    }
    const name = token(value);
    if (felling.has(name)) causes.add("fell");
    if (canal.has(name) || (["presentlandmarkbuiltorrepaired", "repair"].includes(name) &&
        token(node.landmark ?? node.target) === "canal")) causes.add("repair");
  }
}

// Follow explicit negation through condition groups. A negated trigger's
// alternative branch may still be the one that runs during degradation.
function hasDecline(node, inverted = false) {
  if (Array.isArray(node)) return node.some(child => hasDecline(child, inverted));
  if (!record(node)) return !inverted && degraded.has(token(node));
  const flip = inverted !== Boolean(negates(node, predicateNames(node)));
  if (!flip && types(node).some(name => degraded.has(name))) return true;
  return Object.entries(node).some(([k, v]) => {
    const key = token(k);
    if (degraded.has(key)) return flip ? v === false : active(v);
    if (negative.has(key)) return hasDecline(v, !flip);
    return (triggers.has(key) || conditions.has(key) || all.has(key) || any.has(key) || key === "value") &&
      hasDecline(v, flip);
  });
}

// §8: the legacy audit approved zero class-C exceptions. New records never
// qualify. Keep the registry separate from payloads, including "legacy" flags.
export const legacyExceptions = Object.freeze([]);

export function checkExceptions(entries, reachedStages) {
  return entries.flatMap(({ auditId, rule, expiresAt }) => {
    if (!text(auditId) || !text(rule) || !text(expiresAt) || reachedStages.has(expiresAt))
      return [{ path: "docs/audits/CONSTITUTION_LEGACY_AUDIT.md",
        detail: "Missing or expired legacy exception: " + auditId }];
    return [];
  });
}

export function lintContent(files, previous = () => undefined) {
  const errors = checkExceptions(legacyExceptions, new Set(["C0", "C1", "F0", "F0-min", "F0-A", "F0-B", "F0-C"]));
  const warnings = [];
  const echoes = new Map();
  const fail = (path, detail) => errors.push({ path, detail });

  function register(cause, value, path) {
    for (const key of [value].flat()) {
      if (!text(key)) continue;
      const earlier = echoes.get(key);
      if (earlier && earlier.cause !== cause) {
        fail(path, "Echo: felling and canal repair share " + key + " with " + earlier.path);
      } else if (!earlier) echoes.set(key, { cause, path });
      if ((cause === "fell" && key === "canal") || (cause === "repair" && key === "grove"))
        fail(path, "Echo: " + key + " is reserved for the other cause");
    }
  }

  function visit(value, path, ctx, prior) {
    if (Array.isArray(value)) {
      const byId = new Map();
      if (Array.isArray(prior)) {
        for (const old of prior) if (old?.id != null) byId.set(String(old.id), old);
      }
      value.forEach((child, i) => {
        const old = child?.id == null ? prior?.[i] : byId.get(String(child.id));
        visit(child, path + "[" + i + "]", ctx, old);
      });
      return;
    }
    if (!record(value)) {
      if (ctx.goal && combat.has(token(value))) fail(path, "C2: combat-only completion");
      if (ctx.effect && ctx.decline && terminal.has(token(value))) fail(path, "C6: lethal degradation effect");
      if (ctx.effect && ctx.noncombat && attacks.has(token(value))) fail(path, "C7: combat input or effect");
      if (ctx.copy && text(value) && evaluation.test(value) && value !== prior)
        warnings.push({ path, detail: "C4: review player-facing wording in context" });
      return;
    }

    const names = types(value);
    const goal = ctx.goal || [value.kind, value.type].some(x => goals.has(token(x)));
    if (goal && (names.some(x => combat.has(x) || any.has(x) || all.has(x)) ||
        Object.keys(value).some(k => all.has(token(k)) || any.has(token(k)) || combat.has(token(k)))) &&
        !requiresWitness(value)) fail(path, "C2: unsafe completion alternative");
    const era = value.era ?? ctx.era;
    const form = ctx.form || names.some(x => x === "form" || x === "animalform");
    const speciesDefinition = form || (ctx.root &&
      ![value.kind, value.type].some(x => animalReferences.has(token(x))));
    const animal = ctx.animal || value.isAnimal === true || (form && animalKinds.has(token(value.id))) ||
      (speciesDefinition && animalKinds.has(token(value.species))) ||
      [value.type, value.kind, value.category, value.entityType].some(x => animalKinds.has(token(x)));
    if (animal && !declared(value.ecologyRole))
      fail(path + ".ecologyRole", "C7: declare an ecological role");
    if (era === "future" && (ctx.root || value.era === "future") && !declared(value.humanTrace))
      fail(path + ".humanTrace", "C9: describe an observable human trace");

    const triggerFields = Object.entries(value).filter(([k]) => triggers.has(token(k)));
    const inverted = Boolean(negates(value, predicateNames(value)));
    const decline = ctx.decline || (!inverted && (names.some(x => degraded.has(x)) || value.degraded === true)) ||
      triggerFields.some(([, v]) => hasDecline(v, inverted));
    const deer = [value, value.form].some(row => token(row) === "deer" || record(row) &&
      [row.id, row.type, row.species, row.kind, row.category, row.entityType].some(x => token(x) === "deer"));
    const playerForm = form || value.form != null ||
      [value.category, value.entityType].some(x => ["form", "animalform"].includes(token(x)));
    const noncombat = ctx.noncombat || (playerForm && deer) || /^forms\/(?:.*\/)?deer\.json(?:\[|$)/i.test(path);
    const reveal = Object.entries(value).some(([k, v]) => ["revealid", "corereveal"].includes(token(k)) && active(v));
    const local = !ctx.goal && !goal && !ctx.story && !reveal &&
      [value.kind, value.type].some(x => localKinds.has(token(x)));
    const causes = new Set(ctx.causes);
    collectCauses(value, causes);
    const writing = names.some(x => scoreKinds.has(x) || writes.has(x));
    for (const [field, child] of Object.entries(value)) {
      const key = token(field);
      const at = path + "." + field;
      const id = token(child);
      const semantic = tags.has(key) || scoreKinds.has(key) ||
        (writing && (key === "name" || key === "id" || key === "key"));
      const layout = ctx.layout && key === "alignment" && layoutValues.has(id) && !writing;
      if ((!layout && moral(key)) || (key === "good" && typeof child === "number") ||
          (semantic && (scorePath(child) || id === "good" && scoreKinds.has(key))))
        fail(at, "C1: evaluative score");
      const localOutcome = local && localKeys.has(key);
      if (!localOutcome && (completion.has(key) || (goal && conditions.has(key) && !names.some(x => any.has(x)))) &&
          !requiresWitness(child)) fail(at, "C2: completion path lacks understanding or repair");

      // Invert only this rule for else. An enclosing degradation still applies.
      const badState = key === "else"
        ? ctx.decline || triggerFields.some(([, v]) => hasDecline(v, !inverted))
        : decline || degraded.has(key);
      if (badState && terminal.has(key) && active(child))
        fail(at, "C6: degradation cannot cause death or forced failure");
      if (noncombat && attacks.has(key) && active(child))
        fail(at, "C7: deer form cannot attack or deal damage");
      if (key === "crosseraecho" || key === "echokey" || key === "echo") {
        for (const cause of causes) register(cause, child, at);
      }
      const nestedCauses = new Set(causes);
      if (felling.has(key)) nestedCauses.add("fell");
      if (canal.has(key)) nestedCauses.add("repair");
      if (nestedCauses.size > causes.size && (text(child) || Array.isArray(child))) {
        for (const cause of nestedCauses) register(cause, child, at);
      }
      visit(child, at, {
        layout: key === "layout", era, decline: badState, noncombat, causes: nestedCauses,
        effect: effectFields.has(key) || key === "else" || badState && degraded.has(key) || key === "kind" || key === "type" || key === "op",
        story: ctx.story || goal || reveal || (!localOutcome && (completion.has(key) || goals.has(key))),
        goal: !localOutcome && goals.has(key), animal: animals.has(key), form: key === "form" || key === "forms",
        copy: copy.has(key) || (ctx.root && path.startsWith("traceGraph/") && traceCopy.has(key)) || (ctx.copy && /^(en|zh|zhcn|zhhans)$/.test(key)) ||
          (["forms/wolf.json.traces", "forms/bird.json.traces"].includes(path) && (key === "past" || key === "future")),
      }, prior?.[field]);
    }
  }

  for (const [path, file] of files) {
    if (file.schema !== "PASS") continue;
    visit(file.value, path, { root: true, form: path.startsWith("forms/"), causes: [] }, previous(path));
  }
  return { errors, warnings };
}

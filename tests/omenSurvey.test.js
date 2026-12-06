import assert from "node:assert/strict";
import test from "node:test";
import {
	catalog,
	construct,
	domains,
	factor,
	journal,
	modifier,
	petition,
	price,
	record,
	resolve,
	rules,
	syncSigns,
	weight,
} from "../src/frontend/src/systems/omens/almanac.js";
import { bearing, compass } from "../src/frontend/src/systems/omens/field.js";
import { camp, fresh, p } from "./fixtures/omenSurvey.js";
const sign = (s, d, id) => {
	const j = journal(s);
	Object.assign(j.daily[d], { active: true, id });
	resolve(s);
};
test("old saves gain isolated defaults; daily rolls survive reload and late blizzards latch", () => {
	for (let seed = 0; seed < 128; seed++) {
		const s = fresh(seed);
		syncSigns(s, 1, 1, "clear");
		const old = structuredClone(s);
		assert.equal(
			Object.values(journal(s).daily).filter((r) => r.active).length,
			2,
		);
		assert.equal(syncSigns(s, 1, 1, "clear"), false);
		assert.deepEqual(old, s);
		const reload = JSON.parse(JSON.stringify(s));
		syncSigns(reload, 2, 2, "clear");
		syncSigns(s, 2, 2, "clear");
		assert.deepEqual(reload, s);
		syncSigns(s, 2, 2, "blizzard");
		syncSigns(s, 2, 2, "clear");
		assert.equal(
			Object.values(s.omens.daily).filter((r) => r.active).length,
			4,
		);
		syncSigns(s, 3, 3, "clear");
		assert.ok(s.omens.festival);
	}
});
test("offering weights change relative odds in deterministic actual draws; losses and gains remain possible", () => {
	const counts = { ask: 0, fire: 0, grove: 0 };
	const good = new Set();
	const bad = new Set();
	for (let seed = 0; seed < 700; seed++) {
		for (const bias of Object.keys(counts)) {
			const s = fresh(seed);
			syncSigns(s, 3, 3, "clear");
			construct(s, "LeyLine", p, true, camp);
			const a = s.omens.daily.LeyLine;
			const old = a.id;
			petition(s, "LeyLine", bias, p);
			const r = catalog[a.id];
			assert.notEqual(a.id, old);
			if (r.tags.includes("Mining")) counts[bias]++;
			(r.good ? good : bad).add(bias);
		}
	}
	assert.ok(counts.fire > counts.ask && counts.grove < counts.fire);
	assert.equal(good.size, 3);
	assert.equal(bad.size, 3);
	assert.equal(weight(catalog["LeyLine.1"], "fire"), 2.5);
});
test("cooldown, resolve, double offering, records, mastery and world ledgers are independent", () => {
	const s = fresh();
	syncSigns(s, 3, 3, "clear");
	const j = s.omens;
	construct(s, "LeyLine", p, true, camp);
	sign(s, "LeyLine", "LeyLine.2");
	petition(s, "LeyLine", "accept", p);
	petition(s, "LeyLine", "accept", p);
	assert.equal(j.focus, 1);
	assert.equal(j.daily.LeyLine.locked, true);
	syncSigns(s, 4, 4, "clear");
	j.focus = 3;
	sign(s, "LeyLine", "LeyLine.2");
	const hunger = s.hunger;
	petition(s, "LeyLine", "bless", p);
	assert.ok(catalog[j.daily.LeyLine.id].good);
	assert.equal(j.focus, 0);
	assert.equal(s.hunger, hunger);
	const before = s.stock.stone;
	resolve(s);
	petition(s, "LeyLine", "ask", p);
	assert.equal(s.stock.stone, before);
	syncSigns(s, 5, 5, "clear");
	sign(s, "LeyLine", "LeyLine.1");
	assert.equal(petition(s, "LeyLine", "ask", p), "Cooldown ends on Day 7.");
	construct(s, "LeyLine", p, true, camp);
	construct(s, "LeyLine", p, true, camp);
	j.daily.LeyLine.active = false;
	assert.equal(price(j, "LeyLine", "fire").cost.coal, 4);
	petition(s, "LeyLine", "fire", p);
	petition(s, "LeyLine", "ask", p);
	assert.equal(j.facilities.LeyLine.uses, 2);
	assert.equal(petition(s, "LeyLine", "ask", p), "Cooldown ends on Day 6.");
	for (const id of Object.keys(catalog).filter((id) =>
		id.startsWith("LeyLine."),
	)) {
		sign(s, "LeyLine", id);
		record(s, "LeyLine", p);
		record(s, "LeyLine", p);
	}
	assert.equal(factor(j, "LeyLine"), 2.35);
	assert.equal(price(j, "LeyLine", "ask").food, 4);
	assert.ok(
		Object.values(j.records).every(
			(history) => new Set(history.map((e) => e.day)).size === history.length,
		),
	);
});
test("six synergies have active effects and terrain preview shares the four placement checks", () => {
	const s = fresh();
	syncSigns(s, 3, 3, "clear");
	const reached = new Set();
	for (let mask = 0; mask < 16; mask++) {
		for (const [i, d] of domains.entries())
			sign(
				s,
				d,
				Object.values(catalog).find(
					(r) => r.domain === d && r.good === Boolean(mask & (1 << i)),
				).id,
			);
		for (const key of s.omens.synergies) reached.add(key);
		assert.ok(domains.every((d) => modifier(s, d) > 0));
	}
	assert.equal(reached.size, rules.synergies.length);
	assert.equal(s.stock.bread, 1);
	for (const [d, t, expected] of [
		["LeyLine", 6, true],
		["CloudQi", 0, false],
		["Celestial", 0, false],
		["Starlight", 5, true],
	]) {
		const r = compass(d, p, (x, y) => (x === p.x && y === p.y - 3 ? t : 1));
		assert.equal(r.good, expected);
		assert.equal(r.cells.length, 1);
	}
	assert.equal(bearing(camp, p), "E");
});

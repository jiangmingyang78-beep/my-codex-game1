import assert from "node:assert/strict";
import test from "node:test";
import { createSurvivalWorld } from "../src/frontend/src/systems/survival/survivalWorldGen.ts";
import {
	insideStarterCamp,
	solidSurvivalTerrain,
} from "../src/frontend/src/systems/survival/survivalBiomes.ts";
import {
	construct,
	domains,
	syncSigns,
} from "../src/frontend/src/systems/omens/almanac.js";
import { gap, surveySites } from "../src/frontend/src/systems/omens/field.js";
import {
	measure,
	readTrail,
	relic,
	verify,
} from "../src/frontend/src/systems/omens/investigation.js";
import {
	commission,
	observe,
	passage,
	seasons,
	windAction,
	windPeriod,
} from "../src/frontend/src/systems/omens/observations.js";
import { camp, p, terrain, walk, fresh, time } from "./fixtures/omenSurvey.js";
test("one seismoscope completes three-point survey, rubbing, casting, exhibit and reinspection", () => {
	const s = fresh();
	syncSigns(s, 1, 1, "clear");
	const j = s.omens;
	j.sites = surveySites(s.seed, camp, terrain, walk);
	const [site] = j.sites;
	assert.ok(site.water);
	assert.equal(j.sites.length, 8);
	assert.deepEqual(surveySites(s.seed, camp, terrain, walk), j.sites);
	construct(s, "LeyLine", p, true, camp);
	assert.match(readTrail(s, "LeyLine", p), /Bead falls/);
	assert.match(verify(s, "LeyLine", site, time), /needed/);
	for (const q of [p, { x: 12, y: 16 }, site]) measure(s, "LeyLine", q, time);
	assert.match(verify(s, "LeyLine", site.decoy, time), /False/);
	assert.match(verify(s, "LeyLine", site, time), /uncovered/);
	assert.match(verify(s, "LeyLine", site, time), /Already/);
	assert.match(relic(s, "display", camp, camp), /Copper head/);
	relic(s, "rub", site, camp);
	relic(s, "cast", camp, camp);
	const before = s.stock.coal;
	relic(s, "cast", camp, camp);
	assert.equal(s.stock.coal, before);
	relic(s, "display", camp, camp);
	assert.equal(j.restored, true);
	assert.match(relic(s, "inspect", camp, camp), /1 lit/);
	assert.deepEqual(j.discoveries, [site.id]);
	assert.equal(j.pieces.head.site, site.id);
	assert.ok(
		surveySites(
			2,
			camp,
			() => 1,
			() => true,
		).every((q) => q.terrain === "open ridge" && gap(q, camp) >= 16),
	);
});
test("four independent evidence routes, false stars and shadow windows", () => {
	for (const domain of domains.slice(1)) {
		const s = fresh();
		syncSigns(s, 1, 1, "clear");
		const j = s.omens;
		j.sites = surveySites(s.seed, camp, terrain, walk);
		const site = j.sites[0],
			t = { night: domain === "Starlight", window: site.window };
		construct(s, domain, p, true, camp);
		readTrail(s, domain, p);
		measure(s, domain, p, t);
		measure(s, domain, site, t);
		if (domain === "Starlight") {
			assert.match(verify(s, domain, site, t), /align/);
			j.field[site.id].tracks.Starlight.aligned = site.rune;
		}
		if (domain === "Celestial")
			assert.match(
				verify(s, domain, site, { ...t, night: true }),
				/not visible/,
			);
		assert.match(verify(s, domain, site, t), /uncovered/);
	}
});
test("dry wind alternatives, archive round-trip, seasonal revisits and a remembered angler report", () => {
	for (const act of ["shelter", "seeds"]) {
		let s = fresh();
		syncSigns(s, 1, 1, "clear");
		s.omens.sites = surveySites(s.seed, camp, terrain, walk);
		windPeriod(s, 1, 11);
		const scar = s.omens.sites[0];
		assert.match(windAction(s, "wind", p), /tomorrow/);
		windPeriod(s, 2, 11);
		windAction(s, act, act === "shelter" ? scar : scar.decoy);
		const stock = { ...s.stock };
		windAction(s, act, scar);
		assert.deepEqual(s.stock, stock);
		s = JSON.parse(JSON.stringify(s));
		windPeriod(s, 3, 11);
		const edge = s.omens.wind.edge;
		assert.ok(passage(s, edge.x, edge.y));
		windAction(s, "wind", edge);
		windAction(s, "wind", edge);
		assert.equal(s.stock.coal, stock.coal + 1);
		windPeriod(s, 4, 11);
		assert.equal(Boolean(passage(s, edge.x, edge.y)), false);
		assert.equal(s.omens.windLog[1].choice, act);
		const env = {
			water: true,
			tree: true,
			rock: true,
			hour: "dawn",
			place: "shore",
			weather: "clear",
			night: false,
			window: 0,
		};
		for (const year of [1, 2])
			for (const season of Object.keys(seasons))
				for (const v of [{}, { night: true }, { window: 1, tree: false }]) {
					observe(s, scar, { ...env, ...v, year, season });
					observe(s, scar, { ...env, ...v, year, season });
				}
		assert.equal(s.omens.history.length, 16);
		commission(s, camp, camp, env);
		commission(s, scar, camp, { ...env, night: true }, scar, "bite");
		assert.match(commission(s, camp, camp, env), /received/);
		assert.match(commission(s, camp, camp, env), /Last time: fish near shore/);
	}
});
test("real frontier chunks choose the same sites after eviction, with seed-specific layouts", () => {
	const signatures = new Set();
	for (const seed of [0, 42, 52, 2048, 0xffffffff]) {
		const world = createSurvivalWorld(seed, 1, true, 5);
		const tile = (x, y) => world.getTileMeta(x, y).tile;
		const locate = () =>
			surveySites(
				seed,
				camp,
				tile,
				(x, y) => !solidSurvivalTerrain(tile(x, y)),
			);
		const first = locate();
		assert.equal(first.length, 8);
		assert.ok(
			first.every(
				(s) =>
					!insideStarterCamp(s.x, s.y) && !solidSurvivalTerrain(tile(s.x, s.y)),
			),
		);
		for (let n = 70; n > 0; n--) world.getChunk(n, -8);
		assert.deepEqual(locate(), first);
		signatures.add(first[0].id);
	}
	assert.ok(signatures.size > 1);
});

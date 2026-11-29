import assert from "node:assert/strict";
import { it } from "node:test";
import {
	campCritterGift,
	createCampCritters,
	critterHopHeight,
	stepCampCritters,
} from "@/systems/survival/campCritters";
import {
	RAID_DIRECTIONS,
	raidDirectionAt,
	raidForecast,
	scheduleRaid,
} from "@/systems/survival/nightForecast";
import { raidApproach, raidSpawnPoints } from "@/systems/survival/raidSpawn";
import { winterDay } from "@/systems/survival/rhythm";
import { LightGrid } from "@/systems/world/lightGrid";

const camp = { x: 0, y: 0 };
const inside = (x: number, y: number) => Math.abs(x) <= 4 && Math.abs(y) <= 4;
const tuning = {
	minSpawnRadius: 15,
	maxSpawnRadius: 22,
	despawnRadius: 30,
	categoryCap: { hostile: 12, elite: 4, neutral: 12 },
};
const key = (cell: { x: number; y: number }) => `${cell.x},${cell.y}`;
const view = { x: -184, y: -104, width: 384, height: 224 };

it("daytime forecast, spawn sector and the marked entrance agree for every cardinal direction", () => {
	const directions = new Set<string>();
	const weaknesses = new Set<string>();
	const clock = winterDay(4, 210, 90, 0);
	const grid = new LightGrid(16);
	grid.sync(0, []);
	for (let seed = 1; seed <= 32; seed++) {
		const raid = { ...scheduleRaid(seed, 0, 1), day: clock.day };
		const forecast = raidForecast(seed, clock, 0, raid);
		assert.ok(forecast.tonight);
		assert.equal(forecast.warning, 0);
		assert.equal(
			raidForecast(seed, clock, forecast.arrival, structuredClone(raid))
				.direction,
			forecast.direction,
		);
		directions.add(forecast.direction);
		weaknesses.add(forecast.weakness);
		const lane = raidApproach(
			camp,
			forecast.direction,
			15,
			22,
			() => true,
			inside,
		);
		const marker = lane.marker;
		assert.ok(marker);
		assert.equal(raidDirectionAt(camp, marker), forecast.direction);
		assert.ok(!inside(marker.x, marker.y));
		assert.ok(lane.defenseCells.has(key(marker)));
		const points = raidSpawnPoints({
			seed,
			day: clock.day,
			age: forecast.arrival,
			remaining: 8,
			center: { x: 8, y: 8 },
			view,
			tile: 16,
			guarded: false,
			routes: lane.spawnRoutes,
			grid,
			tuning,
			enemies: [],
			pool: [
				{ id: "ash_wolf" },
				{ id: "frozen_guard", elementResistance: { chill: 1, burn: 1 } },
			],
		});
		assert.equal(points.length, 8);
		for (const p of points) {
			assert.equal(p.enemyId, "ash_wolf");
			let cell = { x: Math.floor(p.x / 16), y: Math.floor(p.y / 16) };
			while (key(cell) !== key(marker)) {
				assert.equal(raidDirectionAt(camp, cell), forecast.direction);
				assert.ok(!inside(cell.x, cell.y));
				assert.ok(lane.defenseCells.has(key(cell)));
				const parent = lane.routes.get(key(cell));
				assert.ok(parent);
				cell = parent;
			}
		}
	}
	assert.deepEqual([...directions].sort(), Object.keys(RAID_DIRECTIONS).sort());
	assert.deepEqual([...weaknesses].sort(), ["fire", "ice"]);
});

it("repairing or blocking the marked lane preserves the forecast side", () => {
	const first = raidApproach(camp, "North", 15, 22, () => true, inside);
	const marker = first.marker!;
	const same = raidApproach(
		camp,
		"North",
		15,
		22,
		(x, y) => x !== marker.x + 1 || y !== marker.y,
		inside,
		marker,
	);
	assert.deepEqual(same.marker, marker);
	const reroute = raidApproach(
		camp,
		"North",
		15,
		22,
		(x, y) => x !== marker.x || y !== marker.y,
		inside,
		marker,
	);
	assert.ok(reroute.marker);
	assert.notDeepEqual(reroute.marker, marker);
	assert.equal(raidDirectionAt(camp, reroute.marker), "North");
	const blocked = raidApproach(
		camp,
		"North",
		15,
		22,
		(_, y) => y >= -4,
		inside,
		marker,
	);
	assert.equal(blocked.spawnRoutes.size, 0);
});

const ring = {
	center: { x: 4, y: 4 },
	radius: 38,
	bounds: { minX: 0, minY: 0, maxX: 320, maxY: 240 },
};

it("Boids stay inside the map and recover from the hearth center", () => {
	let flock = createCampCritters(1, ring).map((a) => ({
		...a,
		...ring.center,
	}));
	assert.ok(flock.length === 2 || flock.length === 3);
	const bound = ring.bounds;
	for (let i = 0; i < 900; i++) {
		flock = stepCampCritters(flock, 1 / 60, ring, ring.center, i % 2 ? 0 : 100);
		for (const a of flock) {
			assert.ok(a.x >= bound.minX && a.x <= bound.maxX);
			assert.ok(a.y >= bound.minY && a.y <= bound.maxY);
			const d = Math.hypot(a.x - ring.center.x, a.y - ring.center.y);
			assert.ok(
				d >= ring.radius * 0.5 - 0.001 && d <= ring.radius + 18 + 0.001,
			);
		}
	}
	assert.ok(Math.hypot(flock[0].x - flock[1].x, flock[0].y - flock[1].y) > 4);
});

it("fast players trigger a short hop and still players draw critters closer", () => {
	const space = { ...ring, center: { x: 100, y: 100 } };
	const at = { x: 138, y: 100, vx: 0, vy: 0, hop: 0, kind: "fox" as const };
	const player = { x: 125, y: 100 };
	const [flee] = stepCampCritters([at], 0.1, space, player, 80);
	assert.ok(flee.x > at.x && flee.hop > 0);
	const [air] = stepCampCritters([flee], 0.1, space, player, 0);
	assert.ok(critterHopHeight(air.hop) > 0);
	const [curious] = stepCampCritters([at], 0.1, space, player, 0);
	assert.ok(curious.x < at.x && curious.hop === 0);
	const gifts = Array.from({ length: 100 }, (_, slot) =>
		campCritterGift(1, slot),
	);
	assert.deepEqual(new Set(gifts), new Set(["wood", "berry", null]));
	assert.ok(gifts.filter(Boolean).length < 25);
});

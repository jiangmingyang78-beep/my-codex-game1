import assert from "node:assert/strict";
import test from "node:test";
import { InkDecreeVfx } from "@/features/ink/view/fx/inkDecreeVfx";

type Inputs = ConstructorParameters<typeof InkDecreeVfx>;

function fixture() {
	const log: unknown[][] = [];
	let now = 0;
	const pending = new Map<() => void, number>();
	const graphic = {
		setDepth() {
			return this;
		},
		destroy() {
			log.push(["destroy"]);
		},
	};
	const scene = {
		add: { graphics: () => graphic },
		time: {
			delayedCall(ms: number, fire: () => void) {
				pending.set(fire, now + ms);
				return {
					remove(dispatch: boolean) {
						log.push(["remove", dispatch]);
						pending.delete(fire);
						if (dispatch) fire();
					},
				};
			},
		},
	};
	const combat = {
		triggerImpact(...args: Parameters<Inputs[1]["triggerImpact"]>) {
			log.push(["impact", ...args]);
		},
	};
	const fx = new InkDecreeVfx(scene as Inputs[0], combat as Inputs[1]);
	const decree = fx.triggerDecree.bind(fx);
	fx.triggerDecree = (...args) => {
		log.push(["flash", ...args]);
		decree(...args);
	};
	const burst = fx.miracle.burst.bind(fx.miracle);
	fx.miracle.burst = (...args) => {
		log.push(["burst", ...args]);
		burst(...args);
	};
	function advance(ms: number) {
		now += ms;
		for (const [fire, due] of pending) {
			if (now < due) continue;
			pending.delete(fire);
			fire();
		}
	}
	return { fx, log, advance };
}

const stageImpact = [
	"impact",
	50,
	{ durationMs: 150, intensity: 0.006 },
	0.04,
	true,
];

test("stage prelude waits 150 ms of scene time before impact and flash", () => {
	const { fx, log, advance } = fixture();
	fx.start(10, 20, 48, "stage");
	fx.advance(1, true);
	advance(149);
	assert.deepEqual(log, []);
	assert.equal(fx.isActive, true);
	assert.equal(fx.beatId, 0);
	advance(1);
	assert.equal(fx.beatId, 1);
	advance(150);
	assert.deepEqual(log, [stageImpact, ["flash", 10, 20, 48]]);
});

test("reshape replaces a pending stage and starts its own prelude", () => {
	const { fx, log, advance } = fixture();
	fx.start(1, 2, 48, "stage");
	advance(100);
	fx.start(3, 4, 50, "reshape", "eclipse");
	advance(149);
	assert.deepEqual(log, [["remove", false]]);
	assert.equal(fx.miracle.active, false);
	advance(1);
	assert.equal(fx.miracle.active, true);
	assert.deepEqual(log, [
		["remove", false],
		["impact", 50, { durationMs: 180, intensity: 0.0075 }, 0.045, true],
		["flash", 3, 4, 50],
		["burst", "eclipse", 3, 4],
	]);
});

test("rift cancels the prelude and strikes immediately exactly once", () => {
	const { fx, log, advance } = fixture();
	fx.start(1, 2, 50, "reshape", "dawn");
	fx.start(5, 6, 42, "rift");
	assert.deepEqual(log, [
		["remove", false],
		stageImpact,
		["flash", 5, 6, 42],
		["burst", "rift", 5, 6],
	]);
	advance(150);
	assert.equal(log.length, 4);
});

test("revert and disposal cancel outstanding strikes without dispatch", () => {
	const { fx, log, advance } = fixture();
	fx.start(1, 2, 48, "stage");
	fx.triggerRevert(3, 4);
	advance(150);
	assert.deepEqual([fx.revert, fx.originX, fx.originY], [true, 3, 4]);
	assert.deepEqual(log, [["remove", false]]);
	fx.start(5, 6, 50, "reshape", "weather");
	fx.destroy();
	advance(150);
	assert.deepEqual(log, [["remove", false], ["remove", false], ["destroy"]]);
});

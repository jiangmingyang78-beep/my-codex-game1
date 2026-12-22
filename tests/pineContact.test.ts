import assert from "node:assert/strict";
import test from "node:test";
import { PineContact } from "@/game/world/PineContact";

class Sprite {
	width = 26;
	height = 30;
	depth = 123;
	originX = 0.5;
	originY = 23 / 30;
	texture = { key: "snow_pine_camp_1" };
	visible = true;
	crop: number[] = [];
	destroyed = false;
	positions = 0;

	constructor(
		public x: number,
		public y: number,
	) {}
	setTexture(key: string) {
		this.texture.key = key;
	}
	setOrigin(x: number, y: number) {
		this.originX = x;
		this.originY = y;
	}
	setDepth(depth: number) {
		this.depth = depth;
	}
	setCrop(...args: number[]) {
		this.crop = args;
	}
	setPosition(x: number, y: number) {
		this.positions++;
		this.x = x;
		this.y = y;
	}
	setVisible(value: boolean) {
		this.visible = value;
	}
	destroy() {
		this.destroyed = true;
	}
}

function setup() {
	const tree = new Sprite(88, 95);
	const crowns: Sprite[] = [];
	const reads: number[][] = [];
	const contact = new PineContact(
		16,
		(tx, ty) => {
			reads.push([tx, ty]);
			return tx === 5 && ty === 5 ? tree : undefined;
		},
		() => {
			const crown = new Sprite(0, 0);
			crowns.push(crown);
			return crown;
		},
	);
	return { tree, crowns, reads, contact };
}

const left = { x: 72, y: 88 };
const right = { x: 104, y: 88 };
const far = { x: 12000, y: 9000 };

test("a pine leans away from either side without moving the original root", () => {
	const { tree, crowns, contact } = setup();
	contact.sync(left, 16, false);
	const [crown] = crowns;
	const first = crown.x;
	assert.ok(first > tree.x && first < tree.x + 1);
	assert.deepEqual(tree.crop, [0, 18, 26, 12]);
	assert.deepEqual(crown.crop, [0, 0, 26, 18]);
	assert.equal(crown.depth, tree.depth);
	assert.equal(crown.y, tree.y);
	for (let i = 0; i < 30; i++) contact.sync(left, 16, false);
	assert.ok(crown.x > first && crown.x <= tree.x + 2.5);
	contact.sync(right, 16, false);
	assert.ok(crown.x > tree.x);
	for (let i = 0; i < 30; i++) contact.sync(right, 16, false);
	assert.ok(crown.x < tree.x);
	assert.deepEqual([tree.x, tree.y, tree.positions], [88, 95, 0]);
	assert.equal(crowns.length, 1);
});

test("local queries stay bounded and a teleport lets the old crown settle", () => {
	const { tree, crowns, reads, contact } = setup();
	contact.sync({ x: 60, y: 88 }, 16, false);
	assert.equal(crowns.length, 0);
	contact.sync(left, 100, false);
	reads.length = 0;
	const [crown] = crowns;
	const prior = crown.x;
	contact.sync(far, 16, false);
	assert.ok(reads.length > 0 && reads.length <= 25);
	for (const [x, y] of reads) {
		assert.ok(Math.abs(x - 750) <= 2 && Math.abs(y - 562) <= 2);
	}
	assert.ok(crown.x > tree.x && crown.x < prior);
	for (let i = 0; i < 30; i++) contact.sync(far, 16, false);
	assert.deepEqual(tree.crop, []);
	assert.equal(crown.visible, false);
	assert.equal(tree.positions, 0);
});

test("reduced motion restores immediately and skips queries until enabled again", () => {
	const { tree, crowns, reads, contact } = setup();
	contact.sync(left, 16, true);
	assert.equal(crowns.length, 0);
	contact.sync(left, 16, false);
	reads.length = 0;
	contact.sync(left, 0, true);
	assert.equal(reads.length, 0);
	assert.deepEqual(tree.crop, []);
	assert.equal(crowns[0].visible, false);
	tree.texture.key = "tree_2";
	contact.sync(right, 16, false);
	assert.equal(crowns.length, 1);
	assert.equal(crowns[0].texture.key, "tree_2");
	assert.ok(crowns[0].visible && crowns[0].x < tree.x);
	contact.destroy();
	assert.deepEqual(tree.crop, []);
	assert.ok(crowns[0].destroyed && !tree.destroyed);
});

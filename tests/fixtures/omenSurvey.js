export const camp = { x: 6, y: 16 },
	p = { x: 8, y: 16 };
export const terrain = (x, y) => (x === 28 ? 5 : y === -2 ? 6 : 1);
export const walk = (x, y) => terrain(x, y) === 1;
export const fresh = (seed = 58) => ({
	seed,
	age: 0,
	stock: {
		stone: 99,
		wood: 99,
		wheat: 99,
		seed: 99,
		coal: 99,
		bread: 0,
		driedHerb: 0,
	},
	hunger: 99,
	plots: {},
});
export const time = { night: false, window: 1 };

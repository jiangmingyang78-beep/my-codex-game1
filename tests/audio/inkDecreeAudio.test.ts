import assert from "node:assert/strict";
import test from "node:test";
import { setAudioMuted, unlockAudioContext } from "@/audio/audioRuntime";
import { InkAudioEngine } from "@/features/ink/view/fx/inkAudio";
import { FakeContext, FakeNode, installAudio } from "./fakeAudio";

test("ink chimes use the audio clock for the prelude, except immediate perfect invert", (t) => {
	const starts: number[] = [];
	const bands: FakeNode[] = [];
	class InkContext extends FakeContext {
		currentTime = 4;
		createGain() {
			const node = super.createGain();
			Object.assign(node.gain, {
				setValueAtTime() {},
				exponentialRampToValueAtTime() {},
			});
			return node;
		}
		createBufferSource() {
			const node = super.createBufferSource();
			node.start = (at = 0) => starts.push(at);
			return node;
		}
		createBiquadFilter() {
			const node = super.createBiquadFilter();
			Object.assign(node, { Q: { value: 1 } });
			bands.push(node);
			return node;
		}
		createOscillator() {
			const node = this.createBufferSource();
			Object.assign(node.frequency, {
				setValueAtTime() {},
				exponentialRampToValueAtTime() {},
			});
			return node;
		}
	}
	installAudio(t, InkContext);
	const audio = new InkAudioEngine();
	audio.playDecreeVacuumAndChime(4);
	assert.deepEqual(starts, []);
	unlockAudioContext();
	audio.playDecreeVacuumAndChime(4);
	audio.playDecreeVacuumAndChime(4, true);
	audio.playResonance("invert");
	// One ambience loop followed by three pairs of strike and rumble.
	assert.deepEqual(starts, [0, 4.15, 4.15, 4.15, 4.15, 4, 4]);
	assert.deepEqual(
		[1, 8, 15].map((i) => bands[i].frequency.value),
		[118, 92, 112],
	);
	setAudioMuted(true);
	audio.playDecreeVacuumAndChime(4);
	assert.equal(starts.length, 7);
	audio.destroy();
	assert.equal(bands[0].output, undefined);
});

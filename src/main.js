import {Habutat} from './habutat.js';

const audioContext = new AudioContext();

// Browsers only allow audio to start on press for mouse, and on release for touch.
for (const type of ['mousedown', 'pointerup']) {
  window.addEventListener(type, () => {
    if (audioContext.state !== 'running') audioContext.resume();
  }, {capture: true});
}

await audioContext.audioWorklet.addModule(
    new URL('../external/barelymusician/src/processor.js', import.meta.url));

new Habutat(audioContext, document.querySelector('canvas'));

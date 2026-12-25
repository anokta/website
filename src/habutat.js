import {EngineControlType} from '../external/barelymusician/src/control.js';
import {Engine} from '../external/barelymusician/src/engine.js';

import {Beacon} from './beacon.js';
import {damp} from './math.js';

const BEACON_COUNT = 16;
const DELAY_TIME_SPEED = 0.06;
const MAX_DELTA_TIME = 0.05;
const MAX_PIXEL_RATIO = 2.0;

export class Habutat {
  /**
   * @param {AudioContext} audioContext
   * @param {HTMLCanvasElement} canvas
   */
  constructor(audioContext, canvas) {
    this._canvas = canvas;
    this._ctx = canvas.getContext('2d');

    /** @type {Array<Beacon>} */
    this._beacons = [];
    this._beaconIndex = 0;
    this._isCanvasEmpty = true;

    this._delayTime = 0.55;

    this._engine = new Engine(audioContext, () => this._init());
  }

  /**
   * @private
   */
  _init() {
    this._engine.setControl(EngineControlType.DELAY_LPF_CUTOFF, 0.25);
    this._engine.setControl(EngineControlType.DELAY_TIME, this._delayTime);
    this._engine.setControl(EngineControlType.DELAY_FEEDBACK, 0.5);
    this._engine.setControl(EngineControlType.DELAY_PING_PONG, 0.75);
    this._engine.setControl(EngineControlType.DELAY_REVERB_SEND, 0.25);
    this._engine.setControl(EngineControlType.REVERB_DAMPING, 0.2);
    this._engine.setControl(EngineControlType.REVERB_ROOM_SIZE, 0.65);
    for (let i = 0; i < BEACON_COUNT; ++i) {
      this._beacons.push(new Beacon(this._engine));
    }

    this._canvas.addEventListener('contextmenu', (event) => event.preventDefault());
    // Prevent the long press gesture which otherwise vibrates on mobile while holding a note.
    this._canvas.addEventListener(
        'touchstart', (event) => event.preventDefault(), {passive: false});
    this._canvas.addEventListener('pointerdown', (event) => this._onPointerDown(event));
    this._canvas.addEventListener('pointermove', (event) => this._onPointerMove(event));
    this._canvas.addEventListener('pointerup', (event) => this._onPointerUp(event));
    this._canvas.addEventListener('pointercancel', (event) => this._onPointerUp(event));
    document.addEventListener('visibilitychange', () => this._onVisibilityChange());
    window.addEventListener('resize', () => this._resize());
    this._resize();

    let lastTime = performance.now();
    const updateAndRenderLoop = (now) => {
      const dt = Math.min(Math.max((now - lastTime) / 1000.0, 0.0), MAX_DELTA_TIME);
      lastTime = now;
      this._update(dt);
      this._render();
      requestAnimationFrame(updateAndRenderLoop);
    };
    requestAnimationFrame(updateAndRenderLoop);
  }

  /**
   * @param {PointerEvent} event
   * @private
   */
  _onPointerDown(event) {
    this._canvas.setPointerCapture(event.pointerId);
    for (let i = 0; i < BEACON_COUNT; ++i) {  // skip the beacons that are still held
      const beacon = this._beacons[this._beaconIndex];
      this._beaconIndex = (this._beaconIndex + 1) % BEACON_COUNT;
      if (!beacon.isActive) {
        beacon.pointerDown(event.pointerId, event.clientX, event.clientY);
        this._engine.update();  // play right away instead of waiting for the next frame
        return;
      }
    }
  }

  /**
   * @param {PointerEvent} event
   * @private
   */
  _onPointerMove(event) {
    this._findBeacon(event.pointerId)?.pointerMove(event.clientX, event.clientY);
  }

  /**
   * @param {PointerEvent} event
   * @private
   */
  _onPointerUp(event) {
    this._findBeacon(event.pointerId)?.pointerUp();
    this._engine.update();
  }

  /**
   * @private
   */
  _onVisibilityChange() {
    if (!document.hidden) return;
    // Updates pause while the page is hidden, so release the held notes before they get stuck.
    for (const beacon of this._beacons) {
      beacon.pointerUp();
    }
    this._engine.update();
  }

  /**
   * @param {number} pointerId
   * @return {Beacon|undefined}
   * @private
   */
  _findBeacon(pointerId) {
    return this._beacons.find((beacon) => beacon.pointerId === pointerId);
  }

  /**
   * @private
   */
  _resize() {
    this._width = window.innerWidth;
    this._height = window.innerHeight;

    // Resizing the canvas resets its context state.
    const scale = Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO);
    this._canvas.width = Math.round(this._width * scale);
    this._canvas.height = Math.round(this._height * scale);
    this._ctx.scale(scale, scale);
  }

  /**
   * @param {number} dt
   * @private
   */
  _update(dt) {
    const targetDelayTime = 0.5 + Math.random();
    this._delayTime = damp(this._delayTime, targetDelayTime, DELAY_TIME_SPEED, dt);
    this._engine.setControl(EngineControlType.DELAY_TIME, this._delayTime);

    for (const beacon of this._beacons) {
      beacon.update(dt);
    }
    this._engine.update();
  }

  /**
   * @private
   */
  _render() {
    // Leave the canvas alone while there is nothing to draw, so that the page can stay idle.
    const isEmpty = !this._beacons.some((beacon) => beacon.isVisible);
    if (isEmpty && this._isCanvasEmpty) return;
    this._isCanvasEmpty = isEmpty;

    this._ctx.clearRect(0, 0, this._width, this._height);
    for (let i = 0; i < BEACON_COUNT; ++i) {  // use indices to keep z-ordering
      this._beacons[(this._beaconIndex + i) % BEACON_COUNT].render(
          this._ctx, this._width, this._height);
    }
  }
}

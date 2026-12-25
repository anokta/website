import {InstrumentControlType, NoteControlType} from '../external/barelymusician/src/control.js';
import {Engine} from '../external/barelymusician/src/engine.js';

import {damp} from './math.js';

const MAX_RADIUS = 0.19;
const MIN_GAIN = 0.001;
const VOLUME = 0.9;

const GAIN_SPEED = 1.18;
const POSITION_SPEED = 25.0;
const PITCH_SHIFT_SPEED = 2.0;

export class Beacon {
  /**
   * @param {Engine} engine
   */
  constructor(engine) {
    this._isActive = false;
    this._pointerId = null;

    this._color = '';
    this._gain = 0.0;
    this._pitch = 0.0;
    this._pitchShift = 0.0;

    this._x = 0.0;
    this._y = 0.0;
    this._targetX = 0.0;
    this._targetY = 0.0;

    this._instrument = engine.createInstrument();
    this._instrument.setControl(InstrumentControlType.DELAY_SEND, 0.1);
    this._instrument.setControl(InstrumentControlType.REVERB_SEND, 0.25);
    this._instrument.setControl(InstrumentControlType.ATTACK, 0.05);
    this._instrument.setControl(InstrumentControlType.RELEASE, 2.5);
    this._instrument.setControl(InstrumentControlType.OSC_SHAPE, 0.09);
  }

  /**
   * @param {number} pointerId
   * @param {number} x
   * @param {number} y
   */
  pointerDown(pointerId, x, y) {
    if (this._isActive) return;

    this._isActive = true;
    this._pointerId = pointerId;

    this._x = x;
    this._y = y;
    this._targetX = x;
    this._targetY = y;

    this._color = `hsl(${Math.random() * 180.0}, 100%, 80%)`;
    this._pitch = Math.random();
    this._pitchShift = 0.0;

    this._setGain(0.0);
    this._instrument.setNoteOn(this._pitch);
  }

  /**
   * @param {number} x
   * @param {number} y
   */
  pointerMove(x, y) {
    if (!this._isActive) return;

    this._targetX = x;
    this._targetY = y;
    this._pitchShift =
        Math.min(Math.max(this._pitchShift + (Math.random() - 0.5) * 0.01, -0.5), 0.5);
  }

  pointerUp() {
    if (!this._isActive) return;

    this._isActive = false;
    this._pointerId = null;
    this._pitchShift = 0.0;

    this._setGain(1.0);
    this._instrument.setNoteOff(this._pitch);
  }

  /**
   * @param {number} dt
   */
  update(dt) {
    if (!this._isActive && !this.isVisible) return;

    this._x = damp(this._x, this._targetX, POSITION_SPEED, dt);
    this._y = damp(this._y, this._targetY, POSITION_SPEED, dt);

    this._pitchShift = damp(this._pitchShift, 0.0, PITCH_SHIFT_SPEED, dt);
    this._instrument.setNoteControl(this._pitch, NoteControlType.PITCH_SHIFT, this._pitchShift);

    if (this._isActive) {
      this._setGain(damp(this._gain, 0.5, GAIN_SPEED, dt));
    } else {
      const gain = damp(this._gain, 0.0, 2.0 * GAIN_SPEED, dt);
      this._setGain(gain > MIN_GAIN ? gain : 0.0);
    }
  }

  /**
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} width
   * @param {number} height
   */
  render(ctx, width, height) {
    if (!this.isVisible) return;

    const radius = this._gain * MAX_RADIUS * Math.min(width, height);
    ctx.fillStyle = this._color;
    ctx.beginPath();
    ctx.arc(this._x, this._y, radius, 0.0, 2.0 * Math.PI);
    ctx.fill();
  }

  get isActive() {
    return this._isActive;
  }

  get isVisible() {
    return this._gain > 0.0;
  }

  get pointerId() {
    return this._pointerId;
  }

  /**
   * @param {number} gain
   * @private
   */
  _setGain(gain) {
    this._gain = gain;
    this._instrument.setControl(InstrumentControlType.GAIN, VOLUME * gain);
  }
}

import type { Direction, Speed } from "../types";

/** "Fast" starts above this many window heights per second… */
export const FAST_ENTER = 1.8;
/** …and ends below this many. The gap stops the ally flickering between two animations. */
export const FAST_EXIT = 1.2;
/** Below this many px/s the reader counts as stopped. */
export const MOVE_MIN = 30;
/** Above this many window heights per second, it counts as a warp (smooth-scrolled Home, End or links). */
export const WARP_SPEED = 6;
/** Smoothing time constant in ms. */
const SMOOTH_MS = 90;

export interface Sample {
  /** Smoothed speed in px/s, negative when scrolling up. */
  v: number;
  moving: boolean;
  dir: Direction;
  speed: Speed;
  /** True for a jump of more than 1.5 screens in one frame, or a speed above WARP_SPEED (Home, End, links). */
  warp: boolean;
}

/** Turns scroll positions into a smoothed speed. Jumps (Home, End, links) don't count as speed. */
export class SpeedTracker {
  v = 0;
  private fast = false;
  private lastY: number | null = null;
  private lastT: number | null = null;

  /** Feed one animation frame. `vh` is the window height, so speed feels the same on every screen. */
  sample(y: number, t: number, vh: number): Sample {
    this.lastY ??= y;
    this.lastT ??= t - 16;
    const dt = Math.min(100, Math.max(4, t - this.lastT));
    const jumped = Math.abs(y - this.lastY) > vh * 1.5;
    const dy = jumped ? 0 : y - this.lastY;
    this.v += ((dy / dt) * 1000 - this.v) * (1 - Math.exp(-dt / SMOOTH_MS));
    this.lastY = y;
    this.lastT = t;

    const sp = Math.abs(this.v);
    const moving = sp > MOVE_MIN;
    this.fast = moving && (this.fast ? sp > FAST_EXIT * vh : sp > FAST_ENTER * vh);
    return { v: this.v, moving, dir: this.v < 0 ? "up" : "down", speed: this.fast ? "fast" : "slow", warp: jumped || sp > WARP_SPEED * vh };
  }

  /** The loop is pausing: forget the frame time and speed, keep the position. */
  pause(): void {
    this.lastT = null;
    this.v = 0;
    this.fast = false;
  }

  /** Start from a position without counting it as movement. */
  reset(y: number): void {
    this.pause();
    this.lastY = y;
  }
}

/**
 * Rive art for Scroally. Bring your own Rive runtime:
 *
 *   import * as rive from "@rive-app/canvas";
 *   import { useRive } from "scroally/rive";
 *   useRive(rive);
 *
 * An ally with `"art": { "format": "rive", "src": "bat.riv", "stateMachine": "Ally" }` drives that
 * state machine: a boolean input named after the playing animation is set to true (the others to
 * false), and a trigger input with that name is fired. Without a state machine, Rive plays the
 * animation with that name.
 */
import { registerRenderer } from "./dom/renderers";

/** Rive's state machine input types. */
const BOOLEAN = 59;
const TRIGGER = 58;

/** The parts of the Rive runtime Scroally uses. */
export interface RiveRuntime {
  Rive: new (params: {
    src: string;
    canvas: HTMLCanvasElement;
    stateMachines?: string;
    autoplay?: boolean;
    onLoad?: () => void;
  }) => RiveInstance;
}

export interface RiveInstance {
  play(animation?: string): void;
  stateMachineInputs(stateMachine: string): RiveInput[] | undefined;
  resizeDrawingSurfaceToCanvas(): void;
  cleanup(): void;
}

export interface RiveInput {
  name: string;
  type: number;
  value: number | boolean;
  fire(): void;
}

export function useRive(runtime: RiveRuntime): void {
  registerRenderer("rive", ({ el, ally }) => {
    const art = ally.file.art ?? {};
    if (!art.src) throw new Error(`Scroally: Rive ally "${ally.file.id}" needs "src"`);
    const canvas = document.createElement("canvas");
    el.replaceChildren(canvas);

    let ready = false;
    let wanted: string | null = null;
    const show = (play: string) => {
      if (!art.stateMachine) return instance.play(play);
      for (const input of instance.stateMachineInputs(art.stateMachine) ?? []) {
        if (input.type === BOOLEAN) input.value = input.name === play;
        else if (input.type === TRIGGER && input.name === play) input.fire();
      }
    };
    const instance = new runtime.Rive({
      src: art.src,
      canvas,
      stateMachines: art.stateMachine,
      autoplay: true,
      onLoad: () => {
        ready = true;
        instance.resizeDrawingSurfaceToCanvas();
        if (wanted) show(wanted);
      },
    });
    const resize = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(() => ready && instance.resizeDrawingSurfaceToCanvas());
    resize?.observe(el);

    return {
      play(entry) {
        wanted = entry.play;
        if (ready) show(entry.play);
      },
      destroy() {
        resize?.disconnect();
        instance.cleanup();
      },
    };
  });
}

/**
 * Lottie art for Scroally. Bring your own lottie-web:
 *
 *   import lottie from "lottie-web";
 *   import { useLottie } from "scroally/lottie";
 *   useLottie(lottie);
 *
 * An ally with `"art": { "format": "lottie", "src": "bat.json", "segments": { "flap": [0, 24], ... } }`
 * plays the segment named after each animation. "flap:back" picks a segment for one view only.
 */
import { registerRenderer } from "./dom/renderers";

/** The parts of lottie-web Scroally uses. */
export interface LottiePlayer {
  loadAnimation(params: {
    container: Element;
    renderer?: "svg" | "canvas";
    loop?: boolean;
    autoplay?: boolean;
    animationData?: unknown;
    path?: string;
  }): LottieAnimation;
}

export interface LottieAnimation {
  loop: boolean | number;
  playSegments(segment: [number, number], forceFlag?: boolean): void;
  destroy(): void;
}

export function useLottie(lottie: LottiePlayer): void {
  registerRenderer("lottie", ({ el, ally }) => {
    const art = ally.file.art ?? {};
    const animation = lottie.loadAnimation({
      container: el,
      renderer: "svg",
      loop: true,
      autoplay: false,
      ...(art.data ? { animationData: art.data } : { path: art.src }),
    });
    let playing = "";
    return {
      play(entry, view) {
        const segments = art.segments ?? {};
        const key = segments[`${entry.play}:${view}`] ? `${entry.play}:${view}` : entry.play;
        // No segment for this moment: keep the current animation running.
        if (!segments[key] || key === playing) return;
        playing = key;
        animation.loop = true;
        animation.playSegments(segments[key], true);
      },
      destroy: () => animation.destroy(),
    };
  });
}

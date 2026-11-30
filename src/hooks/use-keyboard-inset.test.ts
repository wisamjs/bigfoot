import { describe, expect, it } from "vitest";
import { keyboardInset } from "@/hooks/use-keyboard-inset";

// An iPhone's layout viewport in Safari, 812px tall; its keyboard covers about 336px.
const LAYOUT = 812;

describe("keyboardInset", () => {
  it("is null with no keyboard open", () => {
    expect(keyboardInset(LAYOUT, { height: LAYOUT, offsetTop: 0, scale: 1 })).toBeNull();
  });

  it("is null while only Safari's toolbar moves", () => {
    expect(keyboardInset(LAYOUT, { height: LAYOUT - 60, offsetTop: 0, scale: 1 })).toBeNull();
  });

  it("is null for a pinch zoom, which shrinks the visual viewport too", () => {
    expect(keyboardInset(LAYOUT, { height: 400, offsetTop: 200, scale: 2 })).toBeNull();
  });

  it("is the keyboard's height and the room above it", () => {
    expect(keyboardInset(LAYOUT, { height: 476, offsetTop: 0, scale: 1 })).toEqual({ bottom: 336, height: 476 });
  });

  it("follows Safari panning the page under the keyboard, which moves the keyboard's top edge down the layout viewport", () => {
    expect(keyboardInset(LAYOUT, { height: 476, offsetTop: 120, scale: 1 })).toEqual({ bottom: 216, height: 476 });
  });

  it("never sits below the layout viewport", () => {
    expect(keyboardInset(LAYOUT, { height: 476, offsetTop: 400, scale: 1 })).toEqual({ bottom: 0, height: 476 });
  });

  it("rounds iOS's fractional sizes to whole pixels", () => {
    expect(keyboardInset(LAYOUT, { height: 475.6, offsetTop: 0.2, scale: 1 })).toEqual({ bottom: 336, height: 476 });
  });
});

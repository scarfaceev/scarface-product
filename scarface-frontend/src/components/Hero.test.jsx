import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import Hero from "./Hero";

vi.mock("framer-motion", () => ({
  motion: {
    div: ({ children, className }) => <div className={className}>{children}</div>,
  },
  useReducedMotion: () => false,
  useScroll: () => ({ scrollYProgress: 0 }),
  useTransform: () => 0,
}));

describe("cinematic hero", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("renders the supplied video and exact hero copy without buttons or an image background", () => {
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      value: vi.fn().mockReturnValue({ matches: false }),
    });

    render(<Hero />);

    expect(screen.getByRole("heading", { name: /Build In Silence\s*Driven By Power/ })).toBeTruthy();
    expect(screen.getByText("Powering the future of electric mobility with intelligent, high-performance EV charging solutions.")).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Explore Chargers" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Contact Us" })).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();

    const video = document.querySelector("#home video");
    expect(video).toBeTruthy();
    expect(video.querySelector("source").getAttribute("src")).toBe("/videos/scarfaceev-hero.mp4");
    expect(video.hasAttribute("autoplay")).toBe(true);
    expect(video.muted).toBe(true);
    expect(video.hasAttribute("loop")).toBe(true);
    expect(video.hasAttribute("playsinline")).toBe(true);
    expect(video.getAttribute("preload")).toBe("metadata");
    expect(video.hasAttribute("controls")).toBe(false);
    expect(video.hasAttribute("poster")).toBe(false);
    expect(document.querySelector("#home img")).toBeNull();
  });
});

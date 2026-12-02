import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Home from "./Home.jsx";

vi.mock("../components/Hero", () => ({ default: () => <section /> }));
vi.mock("../components/Sections", () => {
  const Section = () => <section />;
  return {
    ProductShowcase: Section,
    Features: Section,
    WhyChoose: Section,
    Installation: Section,
    ProductGallery: Section,
    Datasheet: Section,
    FAQ: Section,
    FinalCTA: Section,
    ContactSection: Section,
    About: Section,
    Sustainability: Section,
  };
});
vi.mock("../components/Product3DViewer", () => ({ default: () => <section id="viewer" /> }));

describe("home login restriction", () => {
  beforeEach(() => {
    Object.defineProperty(window, "scrollY", { configurable: true, value: 10 });
  });

  afterEach(() => {
    cleanup();
    Object.defineProperty(window, "scrollY", { configurable: true, value: 0 });
  });

  it("keeps the overlay hidden while authentication loads and shows it for unauthenticated users", async () => {
    const { rerender } = render(<Home isAuthenticated={false} authLoading />);
    const main = screen.getByRole("main");

    expect(main.classList.contains("login-restriction-active")).toBe(false);
    expect(screen.queryByLabelText("Login required")).toBeNull();

    rerender(<Home isAuthenticated={false} authLoading={false} />);

    await waitFor(() => expect(screen.getByLabelText("Login required")).toBeTruthy());
    expect(main.classList.contains("login-restriction-active")).toBe(true);
  });

  it("does not show the restriction overlay for authenticated users", async () => {
    render(<Home isAuthenticated authLoading={false} />);

    await waitFor(() => expect(screen.queryByLabelText("Login required")).toBeNull());
    expect(screen.getByRole("main").classList.contains("login-restriction-active")).toBe(false);
  });
});

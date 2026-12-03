import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import Home from "./Home.jsx";

vi.mock("../components/Hero", () => ({ default: () => <section data-testid="hero" /> }));
vi.mock("../components/ChargerRange", () => ({ default: () => <section data-testid="charger-range" /> }));
vi.mock("../components/Sections", () => {
  const section = (name) => () => <section data-testid={name} />;
  return {
    Features: section("features"),
    EndToEndServices: () => <section data-testid="end-to-end-services" id="end-to-end-services" />,
    Datasheet: () => null,
    FinalCTA: section("cta"),
    ContactSection: section("contact"),
    About: section("about"),
  };
});

describe("public home", () => {
  afterEach(cleanup);

  it("renders the complete public main element without a login overlay", () => {
    render(<Home />);
    const main = screen.getByRole("main");
    expect(main).toBeTruthy();
    expect(Array.from(main.children).map((child) => child.dataset.testid)).toEqual([
      "hero",
      "charger-range",
      "features",
      "end-to-end-services",
      "about",
      "cta",
      "contact",
    ]);
    expect(screen.queryByTestId("installation")).toBeNull();
    expect(screen.queryByTestId("why")).toBeNull();
    expect(screen.queryByLabelText("Login required")).toBeNull();
  });

  it("places end-to-end services between features and About", () => {
    render(<Home />);
    const sections = screen.getByRole("main").querySelectorAll(":scope > section");
    expect(sections[2].dataset.testid).toBe("features");
    expect(sections[3].id).toBe("end-to-end-services");
    expect(sections[4].dataset.testid).toBe("about");
  });
});

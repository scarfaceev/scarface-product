import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import Home from "./Home.jsx";

vi.mock("../components/Hero", () => ({ default: () => <section id="hero" /> }));
vi.mock("../components/Sections", () => {
  const Section = () => <section />;
  return {
    Features: Section,
    EndToEndServices: () => <section id="end-to-end-services" />,
    WhyChoose: Section,
    Installation: Section,
    ProductGallery: Section,
    Datasheet: () => null,
    FinalCTA: Section,
    ContactSection: Section,
    About: Section,
  };
});

describe("public home", () => {
  afterEach(cleanup);

  it("renders the complete public main element without a login overlay", () => {
    render(<Home />);
    expect(screen.getByRole("main")).toBeTruthy();
    expect(screen.queryByLabelText("Login required")).toBeNull();
  });

  it("places end-to-end services third after the hero and features", () => {
    render(<Home />);
    const sections = screen.getByRole("main").querySelectorAll(":scope > section");
    expect(sections[2].id).toBe("end-to-end-services");
  });
});

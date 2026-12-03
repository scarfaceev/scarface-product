import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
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

describe("public home", () => {
  afterEach(cleanup);

  it("renders the complete public main element without a login overlay", () => {
    render(<Home />);
    expect(screen.getByRole("main")).toBeTruthy();
    expect(screen.queryByLabelText("Login required")).toBeNull();
  });
});

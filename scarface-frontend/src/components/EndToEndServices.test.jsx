import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { EndToEndServices } from "./Sections.jsx";

vi.mock("./Reveal", () => ({ default: ({ children }) => children }));

describe("end-to-end services carousel", () => {
  afterEach(cleanup);

  it("shows the requested description on each service slide", () => {
    render(<EndToEndServices />);
    const carousel = screen.getByRole("region", { name: "End-to-end services" });
    const nextButton = screen.getByRole("button", { name: "Next service" });
    const descriptions = [
      "We check parking space, vehicle access, power supply and cable routes to plan your installation.",
      "We match your vehicle, daily driving needs, power supply and preferred speed to a suitable charger.",
      "We document survey findings, confirm installation details, and coordinate required plans and approvals.",
      "We plan charger placement and cabling, install and connect equipment, then test it before handover.",
      "We design your canopy around parking, vehicle clearance and charger access, complementing your property.",
      "We prepare the ground, build required bases, trench cable routes, and finish the area for safe access."
    ];
    const imageDescriptions = [
      "ScarfaceEV technician reviewing site plans with workers at an installation site.",
      "ScarfaceEV representative discussing charging options with customers beside EV chargers.",
      "ScarfaceEV technician completing installation documents at a desk.",
      "Technician wiring an open ScarfaceEV fast charger during installation.",
      "ScarfaceEV fast charger installed under a covered charging canopy.",
      "Workers preparing the ground and building a charging canopy at an installation site."
    ];

    descriptions.forEach((description, index) => {
      const activeSlide = carousel.querySelector('.e2e-slide[aria-hidden="false"]');
      expect(within(activeSlide).getByText(description)).toBeTruthy();
      expect(within(activeSlide).getByRole("img", { name: imageDescriptions[index] })).toBeTruthy();
      if (index < descriptions.length - 1) fireEvent.click(nextButton);
    });
  });

  it("shows site inspection first and advances by swipe and controls", () => {
    render(<EndToEndServices />);
    const carousel = screen.getByRole("region", { name: "End-to-end services" });
    const viewport = carousel.querySelector(".e2e-viewport");

    expect(screen.getByRole("heading", { name: "01. Site Inspection" })).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "02. Suitable Charger Suggestions" })).toBeNull();
    expect(screen.getByRole("img", { name: "ScarfaceEV technician reviewing site plans with workers at an installation site." })).toBeTruthy();

    fireEvent.pointerDown(viewport, { pointerId: 1, pointerType: "touch", isPrimary: true, button: 0, clientX: 240 });
    fireEvent.pointerUp(viewport, { pointerId: 1, pointerType: "touch", isPrimary: true, button: 0, clientX: 80 });
    expect(screen.getByRole("heading", { name: "02. Suitable Charger Suggestions" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Next service" }));
    expect(screen.getByRole("heading", { name: "03. Documentation" })).toBeTruthy();

    for (let index = 0; index < 3; index += 1) {
      fireEvent.click(screen.getByRole("button", { name: "Next service" }));
    }
    expect(screen.getByRole("heading", { name: "06. Civil Works" })).toBeTruthy();

    fireEvent.pointerDown(viewport, { pointerId: 2, pointerType: "touch", isPrimary: true, button: 0, clientX: 240 });
    fireEvent.pointerUp(viewport, { pointerId: 2, pointerType: "touch", isPrimary: true, button: 0, clientX: 80 });
    expect(screen.getByRole("heading", { name: "01. Site Inspection" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Previous service" }));
    expect(screen.getByRole("heading", { name: "06. Civil Works" })).toBeTruthy();
  });

  it("navigates with arrow keys when the carousel or its controls are focused", () => {
    render(<EndToEndServices />);
    const carousel = screen.getByRole("region", { name: "End-to-end services" });
    const viewport = carousel.querySelector(".e2e-viewport");
    const nextButton = screen.getByRole("button", { name: "Next service" });

    viewport.focus();
    fireEvent.keyDown(viewport, { key: "ArrowRight" });
    expect(screen.getByRole("heading", { name: "02. Suitable Charger Suggestions" })).toBeTruthy();

    nextButton.focus();
    fireEvent.keyDown(nextButton, { key: "ArrowRight" });
    expect(screen.getByRole("heading", { name: "03. Documentation" })).toBeTruthy();

    fireEvent.keyDown(nextButton, { key: "ArrowLeft" });
    expect(screen.getByRole("heading", { name: "02. Suitable Charger Suggestions" })).toBeTruthy();
  });
});

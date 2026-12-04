import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import ChargerRange from "./ChargerRange";

const powers = [60, 80, 120, 180, 240, 360];

describe("charger range carousel", () => {
  afterEach(cleanup);

  it("shows the matching supplied image for each selectable rating", () => {
    render(<ChargerRange />);

    for (const power of powers) {
      fireEvent.click(screen.getByRole("button", { name: `Show ${power} kW charger` }));
      const image = screen.getByRole("img", { name: `ScarfaceEV ${power} kW DC fast charger` });
      expect(image.getAttribute("src")).toContain(`${power}kw.png`);
    }

    expect(screen.getAllByRole("button")).toHaveLength(powers.length + 2);
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("shows the capacity-specific description for each charger", () => {
    const descriptions = {
      60: "A 60 kW DC fast charger for everyday use and lower-capacity cars, equipped with two CCS2 Combo connectors.",
      80: "An 80 kW DC fast charger designed for lower-capacity cars, equipped with two CCS2 Combo connectors.",
      120: "A 120 kW DC fast charger designed for medium-capacity cars, equipped with two CCS2 Combo connectors.",
      180: "A 180 kW DC fast charger designed for higher-capacity cars, equipped with two CCS2 Combo connectors.",
      240: "A 240 kW DC fast charger designed for premium cars, equipped with two CCS2 Combo connectors.",
      360: "A 360 kW DC fast charger designed for trucks and buses, equipped with two CCS2 Combo connectors.",
    };
    render(<ChargerRange />);

    for (const power of powers) {
      fireEvent.click(screen.getByRole("button", { name: `Show ${power} kW charger` }));
      expect(screen.getByText(descriptions[power])).toBeTruthy();
    }
  });

  it("wraps around with arrows and responds to keyboard arrow keys", () => {
    render(<ChargerRange />);

    fireEvent.click(screen.getByRole("button", { name: "Previous charger" }));
    expect(screen.getByRole("img", { name: "ScarfaceEV 360 kW DC fast charger" })).toBeTruthy();

    fireEvent.keyDown(screen.getByRole("button", { name: "Show 360 kW charger" }), { key: "ArrowRight" });
    expect(screen.getByRole("img", { name: "ScarfaceEV 60 kW DC fast charger" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Next charger" }));
    expect(screen.getByRole("img", { name: "ScarfaceEV 80 kW DC fast charger" })).toBeTruthy();
  });

  it("navigates with arrow keys when the charger section or its controls are focused", () => {
    render(<ChargerRange />);
    const section = screen.getByRole("region", { name: "EV Charger Product Range" });
    const powerButton = screen.getByRole("button", { name: "Show 80 kW charger" });

    section.focus();
    fireEvent.keyDown(section, { key: "ArrowRight" });
    expect(screen.getByRole("img", { name: "ScarfaceEV 80 kW DC fast charger" })).toBeTruthy();

    powerButton.focus();
    fireEvent.keyDown(powerButton, { key: "ArrowRight" });
    expect(screen.getByRole("img", { name: "ScarfaceEV 120 kW DC fast charger" })).toBeTruthy();

    fireEvent.keyDown(powerButton, { key: "ArrowLeft" });
    expect(screen.getByRole("img", { name: "ScarfaceEV 80 kW DC fast charger" })).toBeTruthy();
  });
});

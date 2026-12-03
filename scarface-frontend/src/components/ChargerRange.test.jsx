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

  it("wraps around with arrows and responds to keyboard arrow keys", () => {
    render(<ChargerRange />);

    fireEvent.click(screen.getByRole("button", { name: "Previous charger" }));
    expect(screen.getByRole("img", { name: "ScarfaceEV 360 kW DC fast charger" })).toBeTruthy();

    fireEvent.keyDown(screen.getByRole("button", { name: "Show 360 kW charger" }), { key: "ArrowRight" });
    expect(screen.getByRole("img", { name: "ScarfaceEV 60 kW DC fast charger" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Next charger" }));
    expect(screen.getByRole("img", { name: "ScarfaceEV 80 kW DC fast charger" })).toBeTruthy();
  });
});

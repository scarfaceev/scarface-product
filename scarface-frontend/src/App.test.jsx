import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "./App.jsx";

vi.mock("./components/Header", () => ({ default: () => <header /> }));
vi.mock("./components/Footer", () => ({ default: () => <footer /> }));
vi.mock("./components/Overlays", () => ({ default: () => null }));
vi.mock("./pages/Home", () => ({ default: () => <main data-testid="home" /> }));

describe("public application", () => {
  afterEach(cleanup);

  it("renders the public page shell", () => {
    render(<App />);
    expect(screen.getByRole("banner")).toBeTruthy();
    expect(screen.getByTestId("home")).toBeTruthy();
  });
});

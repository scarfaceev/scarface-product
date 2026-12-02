import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Login from "./pages/Login.jsx";

vi.mock("./components/SocialAuthButtons.jsx", () => ({
  default: () => null,
}));

describe("verification result messages", () => {
  beforeEach(() => {
    window.history.replaceState({}, "", "/login.html");
  });

  afterEach(() => {
    cleanup();
    window.history.replaceState({}, "", "/");
  });

  it.each([
    ["invalid", "This verification link is invalid."],
    ["expired", "This verification link has expired."],
    ["used", "This verification link has already been used."],
    ["session_failed", "Your email is verified, but we could not start your session."],
    ["unavailable", "We could not complete verification right now."],
  ])("shows an actionable message for a %s link", (result, message) => {
    window.history.replaceState({}, "", `/login.html?verification=${result}`);

    render(<Login />);

    expect(screen.getByRole("alert").textContent).toContain(message);
    expect(screen.getByRole("link", { name: /Create an Account/ })).toBeTruthy();
  });
});

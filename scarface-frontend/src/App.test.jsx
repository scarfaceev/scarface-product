import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App.jsx";

vi.mock("./components/Header", () => ({
  default: ({ isAuthenticated }) => <header data-authenticated={String(isAuthenticated)} />,
}));
vi.mock("./components/Footer", () => ({ default: () => <footer /> }));
vi.mock("./components/Overlays", () => ({ default: () => null }));
vi.mock("./pages/Home", () => ({
  default: ({ isAuthenticated, authLoading }) => (
    <main
      data-testid="home"
      data-authenticated={String(isAuthenticated)}
      data-auth-loading={String(authLoading)}
    />
  ),
}));

const fetchMock = vi.fn();

describe("application auth restoration", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("keeps the home unrestricted while checking the session, then restores the user", async () => {
    let resolveResponse;
    fetchMock.mockReturnValue(new Promise((resolve) => {
      resolveResponse = resolve;
    }));
    render(<App />);

    expect(screen.getByTestId("home").getAttribute("data-auth-loading")).toBe("true");
    expect(screen.getByTestId("home").getAttribute("data-authenticated")).toBe("false");
    expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining("/api/auth/me"), { credentials: "include" });

    await act(async () => {
      resolveResponse({
        ok: true,
        json: async () => ({ data: { id: "user-1", phone: "+1 555 123 4567" } }),
      });
    });

    expect(screen.getByTestId("home").getAttribute("data-auth-loading")).toBe("false");
    expect(screen.getByTestId("home").getAttribute("data-authenticated")).toBe("true");
    expect(screen.getByRole("banner").getAttribute("data-authenticated")).toBe("true");
  });
});

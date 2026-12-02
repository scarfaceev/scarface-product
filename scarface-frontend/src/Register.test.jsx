import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Register from "./pages/Register.jsx";

vi.mock("./components/SocialAuthButtons.jsx", () => ({
  default: () => null,
}));

const fetchMock = vi.fn();

function completeRegistrationForm() {
  fireEvent.change(screen.getByLabelText("Full name"), { target: { value: "Sample User" } });
  fireEvent.change(screen.getByLabelText("Phone number"), { target: { value: "+1 555 123 4567" } });
  fireEvent.change(screen.getByLabelText("Email address"), { target: { value: "person2@gmail.com" } });
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: "SecurePass123!" } });
  fireEvent.change(screen.getByLabelText("Confirm password"), { target: { value: "SecurePass123!" } });
  fireEvent.click(screen.getByLabelText(/I agree to the Terms/));
}

describe("registration form", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("shows a field-level email format error and clears it when corrected", () => {
    render(<Register />);
    const email = screen.getByLabelText("Email address");
    const submit = screen.getByRole("button", { name: "Create Account" });

    fireEvent.change(email, { target: { value: "person@" } });
    fireEvent.blur(email);

    expect(screen.getByRole("alert").textContent).toBe("Please enter a valid email address.");
    expect(email.getAttribute("aria-invalid")).toBe("true");
    expect(submit.disabled).toBe(false);

    fireEvent.change(email, { target: { value: "person@gmail.com" } });

    expect(screen.queryByRole("alert")).toBeNull();
    expect(email.getAttribute("aria-invalid")).toBe("false");
    expect(submit.disabled).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("disables only while submitting and re-enables after successful registration", async () => {
    let resolveResponse;
    fetchMock.mockReturnValue(new Promise((resolve) => {
      resolveResponse = resolve;
    }));
    render(<Register />);
    completeRegistrationForm();

    const submit = screen.getByRole("button", { name: "Create Account" });
    fireEvent.submit(submit.closest("form"));
    expect(submit.disabled).toBe(true);

    await act(async () => {
      resolveResponse({
        ok: true,
        json: async () => ({ data: { emailValidationStatus: "uncertain" } }),
      });
    });

    await waitFor(() => expect(submit.disabled).toBe(false));
    expect(screen.getAllByRole("status").some((node) =>
      node.textContent.includes("Verification email sent"))).toBe(true);
    expect(screen.getByText(/could not confirm this address's deliverability/i)).toBeTruthy();
  });

  it("re-enables after a validation error and clears the error when the email changes", async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      json: async () => ({
        error: {
          fields: [{ path: "email", message: "This email address appears to be undeliverable. Please check it." }],
        },
      }),
    });
    render(<Register />);
    completeRegistrationForm();
    const submit = screen.getByRole("button", { name: "Create Account" });

    fireEvent.submit(submit.closest("form"));
    const emailError = await screen.findByRole("alert");
    expect(emailError.textContent).toBe("This email address appears to be undeliverable. Please check it.");
    expect(submit.disabled).toBe(false);

    fireEvent.change(screen.getByLabelText("Email address"), { target: { value: "person@gmail.com" } });

    expect(screen.queryByRole("alert")).toBeNull();
    expect(submit.disabled).toBe(false);
  });
});

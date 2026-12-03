import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import ContactForm from "./ContactForm";

describe("contact enquiry form", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("keeps the existing fields and submits enquiry data successfully", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal("fetch", fetchMock);
    const { container } = render(<ContactForm />);

    expect(screen.getByPlaceholderText("Name")).toBeTruthy();
    expect(screen.getByPlaceholderText("Email")).toBeTruthy();
    expect(screen.getByPlaceholderText("Phone")).toBeTruthy();
    expect(screen.getByPlaceholderText("Message")).toBeTruthy();
    expect(Array.from(screen.getByLabelText("Interested in").options).map((option) => option.textContent)).toEqual([
      "Home charger",
      "Commercial charger",
      "Consultation",
      "Maintenance & support",
      "Other",
    ]);

    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "A Customer" } });
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "customer@example.com" } });
    fireEvent.change(screen.getByLabelText("Phone"), { target: { value: "8790009063" } });
    fireEvent.change(screen.getByLabelText("Message"), { target: { value: "I would like to discuss a charger installation." } });
    fireEvent.submit(container.querySelector("form"));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const [url, request] = fetchMock.mock.calls[0];
    expect(url).toContain("/api/v1/enquiries");
    expect(request.method).toBe("POST");
    expect(JSON.parse(request.body)).toMatchObject({
      name: "A Customer",
      email: "customer@example.com",
      phone: "8790009063",
      interest: "Home charger",
      message: "I would like to discuss a charger installation.",
    });
    expect((await screen.findByRole("status")).textContent).toContain("Thanks");
  });
});

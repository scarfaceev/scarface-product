import { describe, expect, it } from "vitest";
import { footerLinks } from "./contentData";
import { nav } from "./navigationData";

describe("public navigation", () => {
  it("omits the Services menu and obsolete section anchors", () => {
    expect(nav.some((item) => item.label === "Services")).toBe(false);

    const destinations = [
      ...nav.flatMap((item) => [item.cta[1], ...item.links.map(([, href]) => href)]),
      ...Object.values(footerLinks).flatMap((links) => links.map(([, href]) => href)),
    ];
    expect(destinations).not.toContain("#services");
    expect(destinations).not.toContain("#installation");
    expect(footerLinks.Quick.some(([label]) => label === "Services")).toBe(false);
  });
});

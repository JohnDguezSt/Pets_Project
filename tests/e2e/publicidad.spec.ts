import { expect, test } from "@playwright/test";
import { type AdCampaign, bannerFor } from "../../src/features/ads/campaigns";

/** Regla pura: qué banner toca en cada lugar y fecha. No necesita navegador. */
const campaign: AdCampaign = {
  id: "c1",
  alt: "Negocio: oferta",
  href: "https://example.com",
  wide: "/a.png",
  large: "/b.png",
  slots: ["homeTop", "petProfile"],
  starts: "2026-12-01",
  ends: "2026-12-31",
};

test.describe("bannerFor", () => {
  test("sin campañas, ningún lugar muestra banner", () => {
    expect(bannerFor("homeTop", "2026-12-16")).toBeNull();
    expect(bannerFor("petsEmpty", "2026-12-16")).toBeNull();
  });

  test("solo en sus lugares y dentro de sus fechas (ambas incluidas)", () => {
    const list = [campaign];
    expect(bannerFor("homeTop", "2026-12-01", list)).toBe(campaign);
    expect(bannerFor("petProfile", "2026-12-31", list)).toBe(campaign);
    expect(bannerFor("homeSide1", "2026-12-16", list)).toBeNull();
    expect(bannerFor("homeTop", "2026-11-30", list)).toBeNull();
    expect(bannerFor("homeTop", "2027-01-01", list)).toBeNull();
  });
});

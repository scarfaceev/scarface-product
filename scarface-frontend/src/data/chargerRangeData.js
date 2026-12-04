import { chargerRangeImages } from "./chargerRangeImages";
import { products } from "./productData";

const powers = [60, 80, 120, 180, 240, 360];
const baseProduct = products[0];
const descriptions = {
  60: "A 60 kW DC fast charger for everyday use and lower-capacity cars, equipped with two CCS2 Combo connectors.",
  80: "An 80 kW DC fast charger designed for lower-capacity cars, equipped with two CCS2 Combo connectors.",
  120: "A 120 kW DC fast charger designed for medium-capacity cars, equipped with two CCS2 Combo connectors.",
  180: "A 180 kW DC fast charger designed for higher-capacity cars, equipped with two CCS2 Combo connectors.",
  240: "A 240 kW DC fast charger designed for premium cars, equipped with two CCS2 Combo connectors.",
  360: "A 360 kW DC fast charger designed for trucks and buses, equipped with two CCS2 Combo connectors.",
};

export const chargerRange = powers.map((power, index) => ({
  id: `charger-${power}`,
  power: `${power} kW`,
  image: chargerRangeImages[index],
  category: baseProduct.category,
  description: descriptions[power],
}));

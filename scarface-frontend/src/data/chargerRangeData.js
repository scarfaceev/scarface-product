import { chargerRangeImages } from "./chargerRangeImages";
import { products } from "./productData";

const powers = [60, 80, 120, 180, 240, 360];
const baseProduct = products[0];

export const chargerRange = powers.map((power, index) => ({
  id: `charger-${power}`,
  power: `${power} kW`,
  image: chargerRangeImages[index],
  category: baseProduct.category,
  description: baseProduct.desc,
}));

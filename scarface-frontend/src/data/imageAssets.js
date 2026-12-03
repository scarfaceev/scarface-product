import aboutChargerScene from "../assets/images/about-charger-scene.png";

// EVERY image on the site is configured here. Set `src` to a local file (import or /public path) or a URL.
// src: null => built-in illustration. mobileSrc is optional. Keep credits in ATTRIBUTION.md.
const i = (alt, hue, extra = {}) => ({ src: null, mobileSrc: null, alt, hue, ...extra });
const photo = (alt, src) => ({ src, mobileSrc: null, alt, hue: 168 });
export const images = {
  home: i("EV charging at home", 200), about: photo("ScarfaceEV charger at a scenic EV charging station", aboutChargerScene),
  contact: i("Customer support", 150),
  landscape: i("Aerial view of a mountain valley", 150, { scene: "landscape" }), energy: i("Home energy and EV charging", 140),
  b1: i("EV charging technology", 165), b2: i("Home EV charging", 195), b3: i("Smart energy management", 150),
};

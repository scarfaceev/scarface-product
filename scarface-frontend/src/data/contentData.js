
import siteInspectionPhoto from "../assets/images/end-to-end/site-inspection.png";
import chargerSuggestionsPhoto from "../assets/images/end-to-end/charger-suggestions.png";
import documentationPhoto from "../assets/images/end-to-end/documentation.png";
import electricalInstallationPhoto from "../assets/images/end-to-end/electrical-installation.png";
import canopyDesignPhoto from "../assets/images/end-to-end/canopy-design.png";
import civilWorksPhoto from "../assets/images/end-to-end/civil-works.png";

export const appScreens = [
  ["Charging status", "Follow a session at a glance.", "68%", "Charging now", "Time left: —"],
  ["Charging history", "Review past sessions.", "12", "Sessions", "Last: —"],
  ["Energy information", "See how much energy was used.", "— kWh", "This month", "Cost: —"],
  ["Remote controls", "Start or stop from your phone.", "Ready", "Charger idle", "Tap to start"],
  ["Notifications", "Stay informed on session updates.", "1 new", "Alert", "Session complete"]
];

export const blog = [
  ["b1", "EV charging technology", "How EV charging works", "Sample placeholder article – replace with real content."],
  ["b2", "Home EV charging", "Planning a home charger", "Sample placeholder article – replace with real content."],
  ["b3", "Energy management", "Smarter use of energy", "Sample placeholder article – replace with real content."]
];

export const endToEndServices = [
  { title: "Site Inspection", description: "We check parking space, vehicle access, power supply and cable routes to plan your installation.", image: siteInspectionPhoto, imageAlt: "ScarfaceEV technician reviewing site plans with workers at an installation site." },
  { title: "Suitable Charger Suggestions", description: "We match your vehicle, daily driving needs, power supply and preferred speed to a suitable charger.", image: chargerSuggestionsPhoto, imageAlt: "ScarfaceEV representative discussing charging options with customers beside EV chargers." },
  { title: "Documentation", description: "We document survey findings, confirm installation details, and coordinate required plans and approvals.", image: documentationPhoto, imageAlt: "ScarfaceEV technician completing installation documents at a desk." },
  { title: "Electrical Installation and Connection", description: "We plan charger placement and cabling, install and connect equipment, then test it before handover.", image: electricalInstallationPhoto, imageAlt: "Technician wiring an open ScarfaceEV fast charger during installation." },
  { title: "Canopy Design", description: "We design your canopy around parking, vehicle clearance and charger access, complementing your property.", image: canopyDesignPhoto, imageAlt: "ScarfaceEV fast charger installed under a covered charging canopy." },
  { title: "Civil Works", description: "We prepare the ground, build required bases, trench cable routes, and finish the area for safe access.", image: civilWorksPhoto, imageAlt: "Workers preparing the ground and building a charging canopy at an installation site." }
];

export const footerLinks = {
  Quick: [
    ["Home", "#home"],
    ["About", "#about"],
    ["Contact", "#contact"]
  ],
  Services: [
    ["Home Installation", "#contact"],
    ["Commercial Installation", "#contact"],
    ["Location Assessment", "#contact"],
    ["Site Inspection", "#contact"],
    ["Document Assistance", "#contact"]
  ]
};

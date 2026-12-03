
import siteInspectionPhoto from "../assets/images/end-to-end/site-inspection.jpg";
import chargerSuggestionsPhoto from "../assets/images/end-to-end/charger-suggestions.jpg";
import documentationPhoto from "../assets/images/end-to-end/documentation.jpg";
import electricalInstallationPhoto from "../assets/images/end-to-end/electrical-installation.jpg";
import canopyDesignPhoto from "../assets/images/end-to-end/canopy-design.jpg";
import civilWorksPhoto from "../assets/images/end-to-end/civil-works.jpg";

export const appScreens = [
  ["Charging status", "Follow a session at a glance.", "68%", "Charging now", "Time left: —"],
  ["Charging history", "Review past sessions.", "12", "Sessions", "Last: —"],
  ["Energy information", "See how much energy was used.", "— kWh", "This month", "Cost: —"],
  ["Remote controls", "Start or stop from your phone.", "Ready", "Charger idle", "Tap to start"],
  ["Notifications", "Stay informed on session updates.", "1 new", "Alert", "Session complete"]
];

export const gallery = [
  ["g1", "DC fast charger – front"],
  ["g2", "DC fast charger – front three-quarter"],
  ["g3", "DC fast charger – side angle"],
  ["g4", "DC fast charger – rear"],
  ["g5", "DC fast charger – DC2"],
  ["g6", "DC fast charger – slim side view"]
];

export const blog = [
  ["b1", "EV charging technology", "How EV charging works", "Sample placeholder article – replace with real content."],
  ["b2", "Home EV charging", "Planning a home charger", "Sample placeholder article – replace with real content."],
  ["b3", "Energy management", "Smarter use of energy", "Sample placeholder article – replace with real content."]
];

export const endToEndServices = [
  { title: "Site Inspection", description: "We check parking space, vehicle access, power supply and cable routes to plan your installation.", image: siteInspectionPhoto, imageAlt: "Technician reviewing a tablet at a charging facility." },
  { title: "Suitable Charger Suggestions", description: "We match your vehicle, daily driving needs, power supply and preferred speed to a suitable charger.", image: chargerSuggestionsPhoto, imageAlt: "Installer reviewing charger options on a tablet beside EV chargers." },
  { title: "Documentation", description: "We document survey findings, confirm installation details, and coordinate required plans and approvals.", image: documentationPhoto, imageAlt: "Installation plans and a tablet displaying technical drawings." },
  { title: "Electrical Installation and Connection", description: "We plan charger placement and cabling, install and connect equipment, then test it before handover.", image: electricalInstallationPhoto, imageAlt: "Technician connecting an electric vehicle charger." },
  { title: "Canopy Design", description: "We design your canopy around parking, vehicle clearance and charger access, complementing your property.", image: canopyDesignPhoto, imageAlt: "Electric vehicle charger under a covered canopy." },
  { title: "Civil Works", description: "We prepare the ground, build required bases, trench cable routes, and finish the area for safe access.", image: civilWorksPhoto, imageAlt: "Reinforced foundation prepared for an EV charging installation." }
];

export const footerLinks = {
  Quick: [
    ["Home", "#home"],
    ["Services", "#services"],
    ["About", "#about"],
    ["Contact", "#contact"]
  ],
  Services: [
    ["Home Installation", "#installation"],
    ["Commercial Installation", "#services"],
    ["Location Assessment", "#installation"],
    ["Site Inspection", "#installation"],
    ["Document Assistance", "#contact"]
  ]
};

import Hero from "../components/Hero";
import ChargerRange from "../components/ChargerRange";
import { EndToEndServices, Datasheet, FinalCTA, ContactSection, About } from "../components/Sections";

export default function Home() {
  return (
    <main>
      <Hero />
      <ChargerRange />
      <Datasheet />
      <EndToEndServices />
      <About />
      <FinalCTA />
      <ContactSection />
    </main>
  );
}

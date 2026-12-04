import Hero from "../components/Hero";
import ChargerRange from "../components/ChargerRange";
import { Features, EndToEndServices, Datasheet, FinalCTA, ContactSection, About } from "../components/Sections";

export default function Home() {
  return (
    <main>
      <Hero />
      <ChargerRange />
      <Datasheet />
      <Features />
      <EndToEndServices />
      <About />
      <FinalCTA />
      <ContactSection />
    </main>
  );
}

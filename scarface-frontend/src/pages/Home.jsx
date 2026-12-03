import Hero from "../components/Hero";
import { Features, WhyChoose, Installation, ProductGallery, Datasheet, FinalCTA, ContactSection, About } from "../components/Sections";

export default function Home() {
  return (
    <main>
      <Hero />
      <Datasheet />
      <Features />
      <WhyChoose />
      <Installation />
      <ProductGallery />
      <About />
      <FinalCTA />
      <ContactSection />
    </main>
  );
}

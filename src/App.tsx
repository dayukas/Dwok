import { BenchmarkSection } from './components/BenchmarkSection';
import { EngineSection } from './components/EngineSection';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { HeroSection } from './components/HeroSection';
import { RoadmapWaitlistSection } from './components/RoadmapWaitlistSection';
import { SecuritySection } from './components/SecuritySection';

export default function App() {
  return (
    <div className="min-h-screen bg-[#F6F7F9] text-[#111317]">
      <Header />
      <main>
        <HeroSection />
        <EngineSection />
        <BenchmarkSection />
        <SecuritySection />
        <RoadmapWaitlistSection />
      </main>
      <Footer />
    </div>
  );
}

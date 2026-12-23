import EditorialHeadline from "./components/ui/EditorialHeadline";
import CyclingWordPill from "./components/ui/CyclingWordPill";
import { CONTAINER } from "./components/partials/services/ServiceUI";
import AIInnovationSection from "./components/partials/home/AIInnovationSection";
import CapabilitiesSection from "./components/partials/home/CapabilitiesSection";
import DeliverySpectrumSection from "./components/partials/home/DeliverySpectrumSection";
import EngineeredYourWaySection from "./components/partials/home/EngineeredYourWaySection";
import ExpertiseSection from "./components/partials/home/ExpertiseSection";
import NearshoreIntroSection from "./components/partials/home/NearshoreIntroSection";
import ServicesScrollSection from "./components/partials/home/ServicesScrollSection";
import HomeHeader from "./components/partials/home/Header";
import HomePartner from "./components/partials/home/homepartner";
import IndustriesBusinessDomain from "./components/partials/home/IndustriesBusinessDomain";
import IndustriesIntroSection from "./components/partials/home/IndustriesIntroSection";
import PracticalSolutionsSection from "./components/partials/home/PracticalSolutionsSection";
import ProductDevelopmentSection from "./components/partials/home/ProductDevelopmentSection";
import TechStackSection from "./components/partials/home/TechStackSection";
import WhatWeOfferSection from "./components/partials/home/WhatWeOfferSection";
import WhyCloudNativeSection from "./components/partials/home/WhyCloudNativeSection";

export default function Home() {
  return (
    <main className="min-h-screen">
      <HomeHeader />

      {/* What we do — end-to-end product development */}
      <ProductDevelopmentSection />

      {/* Engineered Your Way — Innovate / Modernize / Accelerate accordion */}
      <EngineeredYourWaySection />

      {/* What We Offer — Discovery, Prototype, Development & Growth */}
      <WhatWeOfferSection />

      {/* Our Capabilities — stacked accordion of the eight capability areas */}
      <CapabilitiesSection />

      {/* Industries intro — same design as the nearshore intro */}
      <IndustriesIntroSection />

      {/* Industries Section */}
      <IndustriesBusinessDomain />

      {/* Services — minimalist numbered accordion */}
      <ServicesScrollSection />

      {/* Engineering Your Way with Agentic AI — benefits of agentic AI */}
      <WhyCloudNativeSection />

      {/* Practical AI & Cloud solutions — where Core Services used to be */}
      <PracticalSolutionsSection />

      {/* Featured innovation — Realtime AI */}
      <AIInnovationSection />

      {/* Dedicated nearshore teams — same design as /nearshore-teams hero */}
      <NearshoreIntroSection />

      {/* Full delivery spectrum, collaboration models, product development */}
      <DeliverySpectrumSection />

      {/* Areas of Expertise — Azure & cloud security (with rotating headline) */}
      <ExpertiseSection />

      {/* Interactive Tech Stack */}
      <TechStackSection />

      {/* Editorial statement — keyword in a serif pill above an oversized serif headline */}
      <section className="bg-white">
        <div className={`${CONTAINER} pb-18 sm:pb-24 lg:pb-36`}>
          <CyclingWordPill words={['AI', 'Cloud', 'Web', 'Agentic']} className="mb-6 lg:mb-8" />
          <EditorialHeadline highlightText="Intelligence" headlineLines={['at every layer', 'of your business.']} />
        </div>
      </section>

      {/* Home Partner Section */}
      <HomePartner />
    </main>
  );
}

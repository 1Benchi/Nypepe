import React from "react";
import { Navbar } from "@/components/Navbar";
import { HeroSection } from "@/components/HeroSection";
import { GoldMarquee } from "@/components/GoldMarquee";
import { CellarUnwrapper } from "@/components/CellarUnwrapper";
import { StepsSection } from "@/components/StepsSection";
import { PepePfpMaker } from "@/components/PepePfpMaker";
import { Footer } from "@/components/Footer";

export default function HomePage() {
  return (
    <main className="min-h-screen overflow-x-clip bg-[#FBF3DF]">
      <Navbar />
      <HeroSection />
      <GoldMarquee />
      <CellarUnwrapper />
      <StepsSection />
      <PepePfpMaker />
      <Footer />
    </main>
  );
}

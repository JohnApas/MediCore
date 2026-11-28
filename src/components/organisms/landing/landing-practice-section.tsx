import { ArrowRight } from "lucide-react";
import { motion } from "framer-motion";
import { Eyebrow } from "@/components/atoms/eyebrow";
import { Button } from "@/components/ui/button";
import { PracticeChartMockup } from "@/components/organisms/landing/practice-chart-mockup";

export function LandingPracticeSection() {
  return (
    <section id="why" className="px-6 pb-20 pt-4">
      <div className="mx-auto grid max-w-[var(--max-width-page)] items-center gap-14 lg:grid-cols-2">
        <motion.div
          initial={{ opacity: 0, x: -16 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.4 }}
        >
          <Eyebrow>BUILT FOR BETTER PRACTICE</Eyebrow>
          <h2 className="mb-5 text-3xl font-bold leading-tight text-medicore-navy md:text-4xl">
            Less admin friction.
            <br />
            <span className="text-medicore-teal">More room for care.</span>
          </h2>
          <p className="mb-7 max-w-md leading-relaxed text-muted-foreground">
            MEDICORE brings clinic operations, patient information, and team coordination into one
            thoughtful experience — so your staff spends less time switching tools and more time
            supporting patients.
          </p>
          <Button variant="secondary" asChild>
            <a href="#platform">
              Preview the dashboard
              <ArrowRight />
            </a>
          </Button>
        </motion.div>
        <PracticeChartMockup />
      </div>
    </section>
  );
}
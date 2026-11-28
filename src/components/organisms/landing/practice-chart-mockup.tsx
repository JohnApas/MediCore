import { Heart, Link2, Scale } from "lucide-react";
import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const bars = [32, 48, 40, 58, 52, 70, 62, 78] as const;

const pillars = [
  { label: "Unified", icon: Link2 },
  { label: "Thoughtful", icon: Heart },
  { label: "Scalable", icon: Scale },
] as const;

export function PracticeChartMockup() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.45 }}
    >
      <Card className="p-6">
        <CardHeader className="p-0 pb-5">
          <CardTitle className="text-lg">One clear view of your practice</CardTitle>
          <p className="text-sm text-muted-foreground">Clinic activity</p>
        </CardHeader>
        <CardContent className="p-0">
          <div
            className="mb-6 flex h-[140px] items-end gap-2 px-1"
            role="img"
            aria-label="Sample clinic activity chart"
          >
            {bars.map((height, index) => (
              <motion.div
                key={index}
                className="min-h-6 flex-1 rounded-t bg-gradient-to-t from-medicore-teal to-medicore-cyan odd:from-medicore-blue odd:to-medicore-cyan"
                initial={{ height: 0 }}
                whileInView={{ height: `${height}%` }}
                viewport={{ once: true }}
                transition={{ delay: index * 0.05, duration: 0.35 }}
              />
            ))}
          </div>
          <div className="grid grid-cols-3 gap-3 border-t border-border pt-4">
            {pillars.map((item) => (
              <div key={item.label} className="flex flex-col items-center gap-1.5 text-xs font-semibold">
                <span className="flex size-9 items-center justify-center rounded-md bg-[color-mix(in_srgb,var(--color-medicore-teal)_12%,white)] text-medicore-teal">
                  <item.icon className="size-[18px]" />
                </span>
                {item.label}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}
import { motion } from "motion/react";
import React, { useEffect, useRef } from "react";

interface Props {
  startingGap?: number;
  Breathing?: boolean;
  gradientColors?: string[];
  gradientStops?: number[];
  animationSpeed?: number;
  breathingRange?: number;
  topOffset?: number;
}

const AnimatedGradientBackground: React.FC<Props> = ({
  startingGap = 120,
  Breathing = true,
  gradientColors = [
    "#0d0f14",
    "#0e1220",
    "#10162c",
    "#121a34",
    "#0f1325",
    "#0d1018",
    "#0d0f14",
  ],
  gradientStops = [32, 48, 60, 70, 80, 90, 100],
  animationSpeed = 0.015,
  breathingRange = 4,
  topOffset = 0,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let animationFrame: number;
    let width = startingGap;
    let dir = 1;

    const animate = () => {
      if (width >= startingGap + breathingRange) dir = -1;
      if (width <= startingGap - breathingRange) dir = 1;
      if (!Breathing) dir = 0;
      width += dir * animationSpeed;

      const stops = gradientStops
        .map((stop, i) => `${gradientColors[i]} ${stop}%`)
        .join(", ");

      if (containerRef.current) {
        containerRef.current.style.background = `radial-gradient(${width}% ${width + topOffset}% at 50% 20%, ${stops})`;
      }
      animationFrame = requestAnimationFrame(animate);
    };

    animationFrame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(animationFrame);
  }, [startingGap, Breathing, gradientColors, gradientStops, animationSpeed, breathingRange, topOffset]);

  return (
    <motion.div
      initial={{ opacity: 0, scale: 1.4 }}
      animate={{ opacity: 1, scale: 1, transition: { duration: 2, ease: [0.25, 0.1, 0.25, 1] } }}
      style={{ position: "absolute", inset: 0, overflow: "hidden", pointerEvents: "none" }}
    >
      <div ref={containerRef} style={{ position: "absolute", inset: 0 }} />
    </motion.div>
  );
};

export default AnimatedGradientBackground;

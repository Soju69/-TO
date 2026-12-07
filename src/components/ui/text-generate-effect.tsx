"use client";
import { useEffect } from "react";
import { motion, stagger, useAnimate, useReducedMotion } from "motion/react";
import { cn } from "@/components/ui/control";

export const TextGenerateEffect = ({
  words,
  className,
  filter = true,
  duration = 0.5,
}: {
  words: string;
  className?: string;
  filter?: boolean;
  duration?: number;
}) => {
  const [scope, animate] = useAnimate();
  const reducedMotion = useReducedMotion();
  const wordsArray = words.match(/\S+|\s+/g) ?? [];

  useEffect(() => {
    if (reducedMotion || !words.trim()) return;
    const animation = animate(
      "span",
      { opacity: 1, filter: filter ? "blur(0px)" : "none" },
      { duration: duration ? duration : 1, delay: stagger(0.2) },
    );
    return () => animation.stop();
  }, [animate, duration, filter, reducedMotion, words]);

  const renderWords = () => (
    <motion.div ref={scope} aria-hidden="true">
      {wordsArray.map((word, idx) =>
        /^\s+$/.test(word) ? word : (
          <motion.span
            key={word + idx}
            className={cn("dark:text-white text-black opacity-0", reducedMotion && "opacity-100")}
            style={{ filter: filter && !reducedMotion ? "blur(10px)" : "none" }}
          >
            {word}
          </motion.span>
        ),
      )}
    </motion.div>
  );

  return (
    <div className={cn("font-bold", className)}>
      <span className="sr-only">{words}</span>
      <div className="mt-4">
        <div className=" dark:text-white text-black text-2xl leading-snug tracking-wide">
          {renderWords()}
        </div>
      </div>
    </div>
  );
};

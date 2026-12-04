"use client";

import { motion } from "framer-motion";
import Image from "next/image";
import { SquigglyDivider } from "@/components/ui/SquigglyDivider";
import { FloraIcon, type Flora } from "@/components/ui/FloraIcon";

const steps: { flora: Flora; num: number; title: string; description: string; color: string }[] = [
  {
    flora: "cockatoo",
    num: 1,
    title: "Scan & Pay",
    description:
      "Look for the yellow Wattl station. Scan the QR code with your phone camera, then tap Apple Pay or Google Pay. No app, no sign-up.",
    color: "#FFC600",
  },
  {
    flora: "wattle",
    num: 2,
    title: "Grab & Charge",
    description:
      "A power bank pops out with Lightning, USB-C and Micro-USB cables built in. Keep it with you while you enjoy your night.",
    color: "#38AAD4",
  },
  {
    flora: "kangaroo",
    num: 3,
    title: "Drop It at Any Wattl Venue",
    description:
      "Done? Pop it back into any Wattl station, here or at the next bar. You only pay for the time you had it.",
    color: "#F4722B",
  },
];

const containerVariants = {
  hidden: {},
  show: {
    transition: { staggerChildren: 0.15 },
  },
};

const stepVariants = {
  hidden: { opacity: 0, y: 30 },
  show: { opacity: 1, y: 0, transition: { duration: 0.5 } },
};

export function HowItWorks() {
  return (
    <>
      <section id="how-it-works" className="relative z-10 bg-brand-blue py-16 pb-24 md:py-24 md:pb-32">
        {/* Power bank cutout, floating in the right gutter on wide screens, tilted on a 45° angle */}
        <div className="pointer-events-none absolute top-1/2 right-[3%] hidden -translate-y-1/2 xl:block 2xl:right-[7%]" aria-hidden="true">
          <Image
            src="/images/kit/power-bank.webp"
            alt=""
            width={1000}
            height={503}
            sizes="280px"
            className="float-gentle h-auto w-[230px] -rotate-45 2xl:w-[280px]"
            style={{ filter: "drop-shadow(10px 10px 0 rgba(26, 26, 26, 0.45))" }}
          />
        </div>
        <div className="mx-auto max-w-[700px] px-4 md:px-6">
          <div className="mb-12 text-center">
            <h2
              className="mb-4 font-heading text-white"
              style={{
                fontSize: "clamp(36px, 6vw, 52px)",
                textShadow: "3px 3px 0 #1A1A1A",
              }}
            >
              How It Works<span className="text-brand-yellow">?</span>
            </h2>
            <p className="mx-auto max-w-xl text-white/80">
              Three steps. No app, no deposit.
            </p>
            <Image
              src="/images/kit/station-and-power-bank.webp"
              alt="Yellow Wattl charging station with a Wattl power bank in front of it"
              width={765}
              height={900}
              sizes="180px"
              className="float-gentle mx-auto mt-8 h-auto w-[160px] -rotate-6 sm:w-[180px] xl:hidden"
              style={{ filter: "drop-shadow(8px 8px 0 rgba(26, 26, 26, 0.45))" }}
            />
          </div>

          {/* Vertical timeline */}
          <div className="relative">
            {/* Station on its stand, planted on the section's bottom edge with its top level with step 1.
                Left offset mirrors the power bank's right-[3%] / 2xl:right-[7%]: this column starts 50vw - 326px from the viewport edge (less 7px for the power bank's rotated overhang). */}
            <div
              className="pointer-events-none absolute top-0 left-[calc(319px-47vw)] -bottom-32 hidden w-[180px] flex-col xl:flex 2xl:left-[calc(319px-43vw)] 2xl:w-[210px]"
              style={{ filter: "drop-shadow(10px 0 0 rgba(26, 26, 26, 0.45))" }}
              aria-hidden="true"
            >
              <Image
                src="/images/kit/station-on-stand.webp"
                alt=""
                width={600}
                height={1428}
                sizes="210px"
                className="h-auto w-full"
              />
              {/* Repeat a slice of the post so the stand reaches the bottom edge at any height */}
              <div
                className="-mt-px flex-1"
                style={{
                  backgroundImage: "url(/images/kit/stand-post.png)",
                  backgroundSize: "100% 4px",
                  backgroundRepeat: "repeat-y",
                }}
              />
            </div>
          <motion.div
            variants={containerVariants}
            initial="hidden"
            whileInView="show"
            viewport={{ once: true, margin: "-80px" }}
            className="flex flex-col items-center"
          >
            {steps.map((step, i) => (
              <motion.div key={step.num} variants={stepVariants} className="w-full">
                <div className="flex items-start gap-5">
                  {/* Icon circle */}
                  <FloraIcon name={step.flora} color={step.color} className="h-[70px] w-[70px]" />

                  {/* Content card */}
                  <div
                    className="flex-1 rounded-card border-3 border-brand-black bg-white p-5 transition-all duration-200 hover:-translate-y-1"
                    style={{ boxShadow: `5px 5px 0 ${step.color}` }}
                  >
                    <p className="mb-1 text-[13px] font-[900] uppercase tracking-[3px] text-brand-black/40">
                      Step {step.num}
                    </p>
                    <h3 className="mb-2 font-heading text-xl text-brand-black">
                      {step.title}
                    </h3>
                    <p className="text-sm leading-relaxed text-brand-black/70" style={{ fontWeight: 600 }}>
                      {step.description}
                    </p>
                  </div>
                </div>

                {/* Connector line between steps */}
                {i < steps.length - 1 && (
                  <div className="flex justify-start pl-[33px]">
                    <div
                      className="my-2 h-12 w-1 rounded-full bg-white/30"
                    />
                  </div>
                )}
              </motion.div>
            ))}
          </motion.div>
          </div>
        </div>
      </section>
      <div className="relative z-0">
        <SquigglyDivider color="#1A1A1A" bg="#FFC600" />
      </div>
    </>
  );
}

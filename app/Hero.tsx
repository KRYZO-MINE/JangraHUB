"use client";
import { useState, useRef } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Gamepad2,
  Cpu,
  Smartphone,
  Gift,
} from "lucide-react";
const banners = [
  {
    img: "preowned",
    icon: Cpu,
    tag: "Pre-owned GPUs",
    a: "More frames.",
    b: "Less spend.",
    desc: "Pre-owned graphics cards · 2–3 month warranty",
    cta: "Shop Pre-owned GPUs",
    link: "/pre-owned-gpu",
  },
  {
    img: "ny2027",
    icon: Gift,
    tag: "New Year sale",
    a: "New year.",
    b: "8% off.",
    desc: "Use code 2027 at checkout. Includes COD.",
    cta: "Shop the sale",
    link: "/shop",
  },
  {
    img: "hero",
    icon: Gamepad2,
    tag: "Gaming gear",
    a: "Play Without",
    b: "Limits.",
    desc: "Controllers, headsets & gear for your next win.",
    cta: "Shop Gaming Gear",
    link: "/category/gaming-gear",
  },
  {
    img: "power",
    icon: Cpu,
    tag: "PC components",
    a: "Power Your",
    b: "Build.",
    desc: "Upgrade your rig with GPUs, processors & more.",
    cta: "Shop PC Parts",
    link: "/category/pc-components",
  },
  {
    img: "redmagic",
    icon: Smartphone,
    tag: "REDMAGIC",
    a: "Gaming.",
    b: "Unplugged.",
    desc: "Explore REDMAGIC and more gaming phones.",
    cta: "Shop Phones",
    link: "/category/smartphones",
  },
];
export default function Hero({ campaign }: { campaign: boolean }) {
  const slides = banners.filter((b) => campaign || b.img !== "ny2027");
  const [index, set] = useState(0),
    touch = useRef(0),
    s = slides[index];
  const go = (dir: number) =>
    set((index + dir + slides.length) % slides.length);
  return (
    <section
      className={"hero hero-" + s.img + (s.img === "power" ? " hero1" : "")}
      aria-label="Featured collections"
      aria-roledescription="carousel"
      onTouchStart={(e) => (touch.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        const delta = touch.current - e.changedTouches[0].clientX;
        if (Math.abs(delta) > 50) go(Math.sign(delta));
      }}
    >
      <img
        className="hero-art"
        key={s.img}
        alt=""
        src={"/images/" + s.img + ".webp"}
        fetchPriority="high"
      />
      <div className="glints" aria-hidden>
        {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
          <i key={i} />
        ))}
      </div>
      <div key={s.tag} className="hero-copy" aria-live="polite">
        <div className="eyebrow">
          <s.icon size={20} />
          {s.tag}
        </div>
        <h1>
          {s.a}
          <br />
          <span>{s.b}</span>
        </h1>
        <p>{s.desc}</p>
        <a className="btn hero-cta" href={s.link}>
          {s.cta}
        </a>
      </div>
      <div className="dots">
        {slides.map((slide, i) => (
          <button
            key={slide.img}
            aria-label={"Show " + slide.tag}
            aria-current={index === i}
            onClick={() => set(i)}
          />
        ))}
      </div>
      <div className="slide-buttons">
        <button aria-label="Previous slide" onClick={() => go(-1)}>
          <ChevronLeft />
        </button>
        <button aria-label="Next slide" onClick={() => go(1)}>
          <ChevronRight />
        </button>
      </div>
    </section>
  );
}

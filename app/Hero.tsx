"use client";
import { useState, useRef } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Gamepad2,
  Cpu,
  Smartphone,
} from "lucide-react";
const slides = [
  {
    img: "hero",
    icon: Gamepad2,
    tag: "Gaming gear",
    a: "Play Without",
    b: "Limits.",
    desc: "Controllers, headsets & gear for your next win.",
    cta: "Shop Gaming Gear",
    link: "gaming-gear",
  },
  {
    img: "power",
    icon: Cpu,
    tag: "PC components",
    a: "Power Your",
    b: "Build.",
    desc: "Upgrade your rig with GPUs, processors & more.",
    cta: "Shop PC Parts",
    link: "pc-components",
  },
  {
    img: "mobile",
    icon: Smartphone,
    tag: "Smartphones",
    a: "Make Every",
    b: "Shot Count.",
    desc: "Discover 5G phones from Apple, Samsung & OnePlus.",
    cta: "Shop Phones",
    link: "smartphones",
  },
];
export default function Hero() {
  const [index, set] = useState(0),
    touch = useRef(0),
    s = slides[index];
  const go = (dir: number) =>
    set((index + dir + slides.length) % slides.length);
  return (
    <section
      className={"hero hero" + index}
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
        <a className="btn hero-cta" href={"/category/" + s.link}>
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

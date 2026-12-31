"use client";
import { useState } from "react";
import { type Product, category, money } from "../lib/catalog";
import { conditionName, warrantyLabel, attrs } from "../lib/parts";
import { Columns2 } from "lucide-react";
export function Compare({
  product,
  options,
}: {
  product: Product;
  options: Product[];
}) {
  const [id, select] = useState("");
  if (!options.length) return null;
  const other = options.find((p) => p.id === id);
  return (
    <div className="compare">
      <label className="form-label">
        <span className="inline">
          <Columns2 size={18} />
          Compare products
        </span>
        <select value={id} onChange={(e) => select(e.target.value)}>
          <option value="">Choose another product</option>
          {options.map((p) => (
            <option key={p.id} value={p.id}>
              {p.brand} {p.name}
            </option>
          ))}
        </select>
      </label>
      {other && (
        <div className="versus">
          {[product, other].map((p) => (
            <div key={p.id}>
              <img src={p.image} alt="" />
              <a href={"/product/" + p.id}>
                {p.brand} {p.name}
              </a>
              <strong>{money(p.price)}</strong>
              <span>
                {conditionName(p)}{" "}
                {warrantyLabel(p) && " · " + warrantyLabel(p) + " warranty"}
              </span>
              <span className={p.stock ? "good" : "error"}>
                {p.stock ? "In stock" : "Sold out"}
              </span>
              <ul>
                {Object.entries(attrs(p)).map(([k, v]) => (
                  <li key={k}>
                    {k} · {v}
                  </li>
                ))}
                {p.specs.split("|").map((s, i) => (
                  <li key={i}>{s.trim()}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
const tips: Record<string, [string, string][]> = {
  "pc-components": [
    [
      "Will these parts fit my gaming PC?",
      "Start with your motherboard. Match the CPU socket, memory generation and available M.2 slots. For a graphics card, check its length and thickness against the case, then confirm the power supply has the required connectors and wattage.",
    ],
    [
      "Which PC upgrade should I buy first?",
      "For long load times on a hard drive, consider an SSD. If the computer slows down with several apps open, check your memory use. For low frame rates, check GPU and CPU utilisation in the games you play before upgrading.",
    ],
  ],
  "gaming-gear": [
    [
      "How do I choose a gaming controller?",
      "Check the platforms listed on the product page. PS5 and Xbox controllers have different layouts, and support for features like adaptive triggers varies by game. For PC play, check the game and your Bluetooth or USB connection.",
    ],
    [
      "What matters in a gaming headset?",
      "Match the connection to your console or PC first. For voice chat, look for a microphone you can position close to your mouth. Consider earcup material and weight for longer sessions.",
    ],
  ],
  smartphones: [
    [
      "How much storage do I need on a new phone?",
      "Check the storage used on your current device. Add room for games, offline video and future camera recordings. Compare 128 GB and 256 GB models if you regularly record high-resolution video.",
    ],
    [
      "What should I compare for mobile gaming?",
      "Check the chipset, display refresh rate and battery capacity. Verify the game supports the frame rate you want on the exact phone model.",
    ],
  ],
  tablets: [
    [
      "Which tablet should I buy for studying?",
      "Compare screen size, stylus support and whether a pen is included. A light 11-inch tablet can work well for handwritten notes, while a larger display gives you more space for a textbook alongside a document.",
    ],
    [
      "Wi-Fi or cellular?",
      "Choose Wi-Fi if you usually work at home or use a phone hotspot. A cellular tablet can connect independently with a compatible data plan.",
    ],
  ],
  accessories: [
    [
      "Which keyboard layout is right for my desk?",
      "A compact gaming keyboard leaves more room for a mouse. Check whether you use a number pad, function row or dedicated arrow keys before choosing a 60 percent layout.",
    ],
    [
      "Can a USB-C hub connect my monitor?",
      "Look for an HDMI output on the hub and video output support on the host USB-C port. Check the maximum resolution and refresh rate of both devices.",
    ],
  ],
  audio: [
    [
      "Which wireless earbuds suit commuting?",
      "Check the ear tip fit and noise control options. A transparency mode is useful when you need to hear announcements. Compare listening time on one charge separately from the charging case.",
    ],
    [
      "How do I pick a portable Bluetooth speaker?",
      "Compare speaker size, battery life and the listed water resistance rating. Check the manufacturer’s pairing support if you plan to link two speakers.",
    ],
  ],
};
export function Guide({ id }: { id: string }) {
  return (
    <section className="guide">
      <h2>{category(id)?.name} buying guide</h2>
      {tips[id]?.map(([q, a]) => (
        <details key={q}>
          <summary>{q}</summary>
          <p>{a}</p>
        </details>
      ))}
    </section>
  );
}

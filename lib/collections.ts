import { gpu, used, attrs } from "./parts";
import type { Product } from "./catalog";
export const graphicsPages = ["pre-owned-gpu", "new-gpu"];
export function collection(section: string) {
  const graphics = graphicsPages.includes(section);
  const condition = graphics
    ? section.replace("-gpu", "")
    : ["new", "pre-owned"].includes(section)
      ? section
      : "";
  const pre = condition === "pre-owned";
  const label = condition ? (pre ? "Pre-owned" : "New") : "";
  return {
    graphics,
    condition,
    pre,
    label,
    title: label + " Graphics Cards (GPUs)",
    description: pre
      ? "Compare used GPUs in India by price, VRAM and chipset. Pre-owned graphics cards come with 2–3 months of warranty. Check the exact term on each listing."
      : "Compare new graphics cards in India by price, chipset and VRAM. New GPUs come with 1–3 years of warranty depending on the model.",
    matches: (p: Product) =>
      (!graphics || gpu(p)) && (!condition || used(p) === pre),
  };
}
export function gpuInfo(p: Product) {
  const data = attrs(p);
  return {
    chip:
      data.Chipset ||
      (/GeForce|GTX|RTX/i.test(p.name)
        ? "NVIDIA"
        : /Radeon/i.test(p.name)
          ? "AMD"
          : /Arc/i.test(p.name)
            ? "Intel"
            : ""),
    memory:
      data.VRAM ||
      (p.name + " " + p.specs)
        .match(/\b\d+\s?GB\b/i)?.[0]
        .replace(/\s?gb/i, " GB") ||
      "",
  };
}

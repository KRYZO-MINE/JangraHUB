import type { Product } from "./catalog";
type Fields = Record<string, string>;
type Part = {
  dept: string;
  id: string;
  label: string;
  brands: string[];
  fields: Fields;
};
function part(
  dept: string,
  id: string,
  label: string,
  brands: string,
  fields: Fields,
): Part {
  return { dept, id, label, brands: brands.split("|"), fields };
}
const pc = "pc-components",
  game = "gaming-gear",
  extras = "accessories";
const board = "ASUS|MSI|Gigabyte|ASRock";
const cooling =
  "Cooler Master|DeepCool|Corsair|NZXT|Ant Esports|Arctic|Noctua|Lian Li";
const gear = "Logitech|Razer|Corsair|HyperX|Redragon|SteelSeries|Ant Esports";
const phone =
  "Apple|Samsung|OnePlus|REDMAGIC|Google|Motorola|Xiaomi|POCO|realme|vivo|OPPO|ASUS|Nothing";
const storage = "WD|Seagate|Samsung|Crucial|Kingston|ADATA|Corsair|SanDisk";
const capacity = "128 GB|256 GB|512 GB|1 TB|2 TB|4 TB|8 TB";
const memory = "4 GB|6 GB|8 GB|12 GB|16 GB|24 GB|32 GB|48 GB|64 GB";
const socket = "AM4|AM5|LGA 1151|LGA 1200|LGA 1700|LGA 1851";
const size = "ATX|Micro ATX|Mini ITX|E-ATX";
const hz = "60 Hz|90 Hz|120 Hz|144 Hz|165 Hz|180 Hz|240 Hz|360 Hz";
const platform = "PC|PS5|PS4|Xbox|Switch|Android|iOS|Multi-platform";
const wired = "USB|Bluetooth|2.4 GHz|Wired|Multi-mode";
const audio =
  "Sony|JBL|Apple|Samsung|boAt|Nothing|OnePlus|Sennheiser|Bose|Soundcore";
export const partners: Fields = {
  NVIDIA:
    board.replace("|ASRock", "") +
    "|Zotac|Inno3D|Galax|Colorful|EVGA|PNY|Palit|Gainward|NVIDIA",
  AMD: board + "|Sapphire|PowerColor|XFX|AMD",
  Intel: "Intel|ASRock|Sparkle|Acer|MSI",
};
const mobile = {
  Chipset: "Snapdragon|Dimensity|Apple A|Apple M|Exynos|Tensor",
  RAM: memory,
  Storage: capacity,
  Display: "AMOLED|OLED|LCD|Mini LED",
  "Refresh rate": hz,
  Colour: "",
};
export const parts = [
  part(
    pc,
    "gpu",
    "Graphics cards (GPU)",
    [...new Set(Object.values(partners).join("|").split("|"))].join("|"),
    {
      VRAM: "2 GB|3 GB|" + memory,
      "Memory type": "GDDR5|GDDR6|GDDR6X|GDDR7",
      "Card length (mm)": "",
      Slots: "1|2|2.5|3|3.5|4",
      "Power connector": "Slot only|6-pin|8-pin|2 × 8-pin|3 × 8-pin|16-pin",
      "Recommended PSU (W)": "",
      "Video outputs": "",
    },
  ),
  part(pc, "cpu", "Processors (CPU)", "Intel|AMD", {
    Socket: socket,
    Cores: "2|4|6|8|10|12|14|16|20|24|32",
    Threads: "",
    "Boost clock (GHz)": "",
    "Integrated graphics": "Yes|No",
  }),
  part(pc, "motherboard", "Motherboards", board + "|Biostar", {
    Socket: socket,
    Chipset: "B450|B550|B650|X670|X870|H510|B660|B760|Z790|Z890",
    "Form factor": size,
    Memory: "DDR3|DDR4|DDR5",
    "Wi-Fi": "Yes|No",
  }),
  part(
    pc,
    "ram",
    "RAM",
    "Corsair|G.Skill|Kingston|Crucial|ADATA|TeamGroup|Samsung",
    {
      Type: "DDR3|DDR4|DDR5",
      Capacity: memory,
      Modules: "1|2|4|8",
      "Speed (MT/s)": "",
      "Form factor": "DIMM|SO-DIMM",
      Latency: "",
    },
  ),
  part(pc, "ssd", "Solid state drives", storage, {
    Interface: "NVMe Gen 3|NVMe Gen 4|NVMe Gen 5|SATA",
    Capacity: capacity,
    Format: "M.2 2280|M.2 2230|2.5 inch",
    "Read speed (MB/s)": "",
  }),
  part(pc, "hdd", "Hard drives", "WD|Seagate|Toshiba", {
    Capacity: capacity,
    Size: "2.5 inch|3.5 inch",
    RPM: "5400|7200",
    Interface: "SATA|USB",
  }),
  part(
    pc,
    "psu",
    "Power supplies",
    "Corsair|Cooler Master|DeepCool|Antec|MSI|Seasonic|Gigabyte|Thermaltake",
    {
      Wattage: "450 W|550 W|650 W|750 W|850 W|1000 W|1200 W",
      Efficiency: "80 Plus|Bronze|Gold|Platinum|Titanium",
      Cables: "Modular|Semi-modular|Fixed",
      Format: "ATX|SFX",
    },
  ),
  part(pc, "case", "Cases & cabinets", cooling + "|Antec|Thermaltake", {
    Size: "Full tower|Mid tower|Mini tower",
    "Board support": size,
    "GPU clearance (mm)": "",
    Colour: "",
  }),
  part(pc, "cooler", "CPU air coolers", cooling, {
    Sockets: socket,
    "Height (mm)": "",
    "Heat pipes": "",
    "Fan size": "92 mm|120 mm|140 mm",
  }),
  part(pc, "aio", "Liquid cooling", cooling, {
    Sockets: socket,
    Radiator: "120 mm|240 mm|280 mm|360 mm|420 mm",
    Lighting: "ARGB|RGB|None",
  }),
  part(pc, "fan", "Case fans", cooling, {
    Size: "80 mm|120 mm|140 mm",
    Control: "PWM|DC",
    Lighting: "ARGB|RGB|None",
    Quantity: "1|2|3",
  }),
  part(pc, "network", "Networking", "TP-Link|ASUS|D-Link|Netgear|Intel", {
    Device: "Router|Adapter|Switch",
    Interface: "Wi-Fi 5|Wi-Fi 6|Wi-Fi 6E|Wi-Fi 7|Ethernet",
    Speed: "",
  }),
  part(pc, "desktop", "Prebuilt PCs", board + "|JangraHub|HP|Dell|Lenovo", {
    Processor: "",
    GPU: "",
    RAM: memory,
    Storage: capacity,
    PSU: "",
    OS: "Windows|Linux|No OS",
  }),
  part(
    pc,
    "paste",
    "Thermal paste & pads",
    "Arctic|Thermal Grizzly|Cooler Master|Noctua",
    { Type: "Paste|Pad", Weight: "", Thickness: "" },
  ),
  part(
    game,
    "console",
    "Consoles",
    "Sony|Microsoft|Nintendo|Valve|ASUS|Lenovo",
    { Platform: platform, Edition: "Disc|Digital|Handheld", Storage: capacity },
  ),
  part(
    game,
    "controller",
    "Controllers",
    "Sony|Microsoft|Nintendo|PowerA|Logitech|Cosmic Byte|8BitDo",
    { Platform: platform, Connection: wired, Colour: "" },
  ),
  part(
    game,
    "monitor",
    "Monitors",
    "LG|Samsung|BenQ|Acer|ASUS|MSI|Dell|Gigabyte|AOC",
    {
      Size: "24 inch|27 inch|32 inch|34 inch",
      Resolution: "1080p|1440p|4K",
      "Refresh rate": hz,
      Panel: "IPS|OLED|VA|TN",
    },
  ),
  part(game, "headset", "Gaming headsets", gear + "|Sony|JBL", {
    Connection: wired,
    Platform: platform,
    "Driver size": "",
    Microphone: "Fixed|Detachable|Retractable",
  }),
  part(game, "mouse", "Gaming mice", gear, {
    Connection: wired,
    DPI: "",
    Sensor: "",
    "Weight (g)": "",
  }),
  part(game, "keyboard", "Gaming keyboards", gear, {
    Layout: "60%|65%|75%|TKL|Full size",
    Switch: "Red|Brown|Blue|Hall effect|Membrane",
    Connection: wired,
  }),
  part(game, "wheel", "Racing wheels", "Logitech|Thrustmaster|Moza|Fanatec", {
    Platform: platform,
    Drive: "Gear|Belt|Direct drive",
    Pedals: "Yes|No",
  }),
  part(game, "laptop", "Gaming laptops", board + "|HP|Acer|Lenovo|Dell|Razer", {
    Processor: "",
    GPU: "",
    RAM: memory,
    Storage: capacity,
    "Refresh rate": hz,
  }),
  part("smartphones", "phone", "Smartphones", phone, {
    ...mobile,
    Network: "4G|5G",
    SIM: "Dual SIM|Single SIM|eSIM",
  }),
  part("tablets", "tablet", "Tablets", phone + "|Lenovo|Microsoft", {
    ...mobile,
    Network: "Wi-Fi|Wi-Fi + 4G|Wi-Fi + 5G",
    Stylus: "Included|Optional|Unsupported",
  }),
  part(extras, "keyboard", "Keyboards", gear, {
    Layout: "60%|65%|75%|TKL|Full size",
    Switch: "Red|Brown|Blue|Hall effect|Membrane",
    Connection: wired,
  }),
  part(extras, "mouse", "Mice", gear, {
    Connection: wired,
    DPI: "",
    Buttons: "",
  }),
  part(
    extras,
    "hub",
    "Hubs & docks",
    "JangraHub|Anker|Belkin|UGREEN|Portronics|Apple",
    {
      Connector: "USB-C|USB-A|Thunderbolt",
      Ports: "",
      "Power delivery (W)": "",
    },
  ),
  part(
    extras,
    "charger",
    "Chargers & cables",
    "Apple|Samsung|Anker|Belkin|UGREEN|OnePlus",
    {
      Input: "USB-C|USB-A|AC",
      Output: "USB-C|Lightning|Micro USB|HDMI|DisplayPort",
      "Power (W)": "",
      "Length (m)": "",
    },
  ),
  part(extras, "webcam", "Webcams", "Logitech|Razer|Elgato|HP", {
    Resolution: "720p|1080p|4K",
    FPS: "30|60|120",
    Connection: wired,
  }),
  part(
    extras,
    "other",
    "Other accessories",
    "JangraHub|Logitech|Razer|Apple|Samsung",
    { Compatibility: "", Material: "", Dimensions: "", Colour: "" },
  ),
  part("audio", "earbuds", "Earbuds", audio, {
    Connection: wired,
    ANC: "Yes|No",
    "Battery (hours)": "",
    Colour: "",
  }),
  part("audio", "speaker", "Speakers", audio, {
    Connection: wired,
    Channels: "1|2|2.1|5.1|7.1",
    "Output (W)": "",
  }),
  part("audio", "headphones", "Headphones", audio, {
    Fit: "On ear|Over ear",
    Connection: wired,
    ANC: "Yes|No",
  }),
  part("audio", "mic", "Microphones", "Rode|Shure|Elgato|HyperX|Blue|Maono", {
    Interface: "USB|XLR|3.5 mm",
    Pattern: "Cardioid|Omnidirectional|Bidirectional",
    Stand: "Included|Optional",
  }),
];
const legacy: Record<string, string> = {
  dualsense: "controller",
  xbox: "controller",
  jbl: "speaker",
  airpods: "earbuds",
};
export function partOf(p: Product) {
  const original = p.image.match(/^\/images\/([a-z]+)\.webp$/)?.[1] || "";
  const match = p.part || legacy[original] || original || p.id;
  const candidates = parts.filter((t) => t.dept === p.category);
  return (
    candidates.find((t) => t.id === match) ||
    (candidates.length === 1 ? candidates[0] : undefined) ||
    candidates.find((t) =>
      (" " + p.name.toLowerCase() + " ").includes(" " + t.id + " "),
    ) ||
    (p.category === pc && /geforce|radeon rx|intel arc|\brtx\s?\d/i.test(p.name)
      ? parts[0]
      : undefined)
  );
}
export function attrs(p: Product): Fields {
  try {
    return JSON.parse(p.attributes || "{}") || {};
  } catch {
    return {};
  }
}
export const used = (p: Product) => p.condition === "pre-owned";
export const conditionName = (p: Product) => (used(p) ? "Pre-owned" : "New");
export const gpu = (p: Product) => partOf(p)?.id === "gpu";
export const warrantyLabel = (p: Product) =>
  p.warranty
    ? p.warranty % 12
      ? p.warranty + " months"
      : p.warranty / 12 + (p.warranty === 12 ? " year" : " years")
    : gpu(p)
      ? used(p)
        ? "2–3 months"
        : "1–3 years"
      : "";
export const logoKey = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
export function logos(p: Product) {
  const t = partOf(p);
  if (!t) return p.brandLogo ? [{ brand: p.brand, path: p.brandLogo }] : [];
  const chip =
    attrs(p).Chipset ||
    (/GeForce/i.test(p.name) ? "NVIDIA" : /Radeon/i.test(p.name) ? "AMD" : "");
  const parent = "/catalog/" + t.dept + "/" + t.id + "/";
  const pair = t.id === "gpu" && Object.hasOwn(partners, chip) ? chip : "";
  const options = pair ? partners[pair].split("|") : t.brands;
  const known = options.find((b) => logoKey(b) === logoKey(p.brand));
  const folder = parent + (pair ? logoKey(pair) + "/" : "");
  return [
    ...(pair && (!p.brandLogo || pair !== p.brand)
      ? [{ brand: pair, path: folder + "logo.svg" }]
      : []),
    ...(p.brandLogo
      ? [{ brand: p.brand, path: p.brandLogo }]
      : known && known !== pair
        ? [{ brand: known, path: folder + logoKey(known) + "/logo.svg" }]
        : []),
  ];
}
export function fieldsFor(
  type: Part,
  brand: string,
  a: Fields,
  isUsed: boolean,
): Fields {
  const cpu =
    brand === "Intel"
      ? {
          Generation: [
            ...Array.from({ length: 14 }, (_, i) => String(14 - i)),
            "Core Ultra 100",
            "Core Ultra 200",
          ].join("|"),
          Family: a.Generation?.includes("Ultra")
            ? "Core Ultra 5|Core Ultra 7|Core Ultra 9"
            : "Core i3|Core i5|Core i7|Core i9|Pentium|Celeron|Xeon",
          Suffix: "Standard|F|T|U|H|K|KF|KS|HK|HX|P|G|Y",
          Model: "",
        }
      : {
          Generation:
            "1000|2000|3000|4000|5000|6000|7000|8000|9000|Ryzen AI 300",
          Family: "Ryzen 3|Ryzen 5|Ryzen 7|Ryzen 9|Threadripper|Athlon|EPYC",
          Suffix: "Standard|X|XT|G|GE|X3D|U|H|HS|HX|F",
          Model: "",
        };
  const graphics = {
    Chipset: "NVIDIA|AMD|Intel",
    Series:
      a.Chipset === "AMD"
        ? "RX 500|RX 5000|RX 6000|RX 7000|RX 9000"
        : a.Chipset === "Intel"
          ? "Arc A|Arc B"
          : "GTX 10|GTX 16|RTX 20|RTX 30|RTX 40|RTX 50",
    Model: "",
  };
  return {
    ...(type.id === "cpu" ? cpu : type.id === "gpu" ? graphics : { Model: "" }),
    ...type.fields,
    ...(isUsed
      ? {
          "Cosmetic grade": "Like new|Excellent|Good|Fair",
          "In the box": "",
          "Wear or repairs": "",
          ...(type.id === "gpu"
            ? {
                "Usage history": "Gaming|Workstation|Mining|Unknown",
                "Stress test": "",
                "Peak temperature (°C)": "",
                "Test date": "",
              }
            : {}),
        }
      : {}),
  };
}

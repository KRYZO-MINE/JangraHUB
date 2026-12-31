"use client";
import { useState } from "react";
import { categories, type Product } from "../lib/catalog";
import { parts, partners, attrs, fieldsFor, partOf, logos } from "../lib/parts";
function Choice({
  name,
  value,
  choices,
  set,
  required = false,
  custom = true,
  hint,
}: {
  name: string;
  value: string;
  choices: string;
  set: (v: string) => void;
  required?: boolean;
  custom?: boolean;
  hint?: string;
}) {
  const list = choices.split("|").filter(Boolean);
  const [other, enter] = useState(!!value && !list.includes(value));
  return (
    <label>
      {name}
      {required ? " *" : ""}
      {list.length > 0 && (
        <select
          required={required}
          value={other ? "_" : value}
          onChange={(e) => {
            const next = e.target.value;
            enter(next === "_");
            set(next === "_" ? "" : next);
          }}
        >
          <option value="">Choose {name.toLowerCase()}</option>
          {list.map((s) => (
            <option key={s}>{s}</option>
          ))}
          {custom && <option value="_">Other / enter manually</option>}
        </select>
      )}
      {(!list.length || other) && (
        <input
          aria-label={name + " value"}
          maxLength={name === "Brand" ? 45 : 160}
          required={required || other}
          value={value}
          placeholder={hint}
          onChange={(e) => set(e.target.value)}
        />
      )}
    </label>
  );
}
export default function InventoryFields({
  edit,
  library,
}: {
  edit: Product;
  library: { brand: string; image: string }[];
}) {
  const [category, cat] = useState(edit.category),
    [part, pick] = useState(partOf(edit)?.id || ""),
    [condition, grade] = useState(edit.condition || "new"),
    [brand, make] = useState(edit.brand),
    [warranty, cover] = useState(edit.warranty || 0),
    [a, details] = useState(() => {
      const attrsForEdit = attrs(edit);
      if (part === "gpu" && !attrsForEdit.Chipset) {
        if (/GeForce|GTX|RTX/i.test(edit.name)) attrsForEdit.Chipset = "NVIDIA";
        else if (/Radeon/i.test(edit.name)) attrsForEdit.Chipset = "AMD";
        else if (/Arc/i.test(edit.name)) attrsForEdit.Chipset = "Intel";
      }
      return attrsForEdit;
    });
  const options = parts.filter((t) => t.dept === category),
    type = options.find((t) => t.id === part),
    pre = condition === "pre-owned",
    gpu = part === "gpu",
    cpu = part === "cpu";
  const fields = type ? fieldsFor(type, brand, a, pre) : {};
  const attributes = JSON.stringify(
    Object.fromEntries(
      Object.entries(a).filter(
        ([key, v]) => Object.hasOwn(fields, key) && v.trim(),
      ),
    ),
  );
  const marks = logos({
    ...edit,
    part,
    category,
    brand,
    attributes,
    brandLogo: library.find(
      (b) => b.brand.toLowerCase() === brand.trim().toLowerCase(),
    )?.image,
  });
  function change(next: string) {
    pick(next);
    make("");
    details({});
    cover(0);
  }
  function field(key: string) {
    return (
      <Choice
        key={
          part +
          key +
          (key === "Family" ? a.Generation : "") +
          (key === "Series" ? a.Chipset : "")
        }
        name={key}
        value={a[key] || ""}
        choices={fields[key]}
        required={
          (cpu && ["Generation", "Family", "Suffix"].includes(key)) ||
          (gpu && key === "Chipset")
        }
        custom={!(gpu && key === "Chipset")}
        hint={
          key === "Model"
            ? cpu
              ? "e.g. i5-10400F"
              : gpu
                ? "e.g. RTX 3060 Ti"
                : "Model number"
            : undefined
        }
        set={(v) => {
          if (gpu && key === "Chipset") {
            make("");
            details({ Chipset: v });
            return;
          }
          const next = { ...a, [key]: v };
          if (cpu && key === "Generation") {
            delete next.Family;
            delete next.Suffix;
            delete next.Model;
          }
          details(next);
        }}
      />
    );
  }
  return (
    <>
      <label>
        Department
        <select
          name="category"
          value={category}
          onChange={(e) => {
            cat(e.target.value);
            change("");
          }}
        >
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        {category === "pc-components" ? "PC part" : "Product type"}
        <select
          required
          name="part"
          value={part}
          onChange={(e) => change(e.target.value)}
        >
          <option value="">Choose a type</option>
          {options.map((t) => (
            <option key={t.id} value={t.id}>
              {t.label}
            </option>
          ))}
        </select>
      </label>
      {type && (
        <>
          <label>
            Condition
            <select
              name="condition"
              value={condition}
              onChange={(e) => {
                grade(e.target.value);
                cover(0);
              }}
            >
              <option value="new">New</option>
              <option value="pre-owned">Pre-owned</option>
            </select>
          </label>
          {gpu && field("Chipset")}
          {(!gpu || a.Chipset) && (
            <Choice
              key={part + category + (gpu ? a.Chipset : "")}
              name="Brand"
              required
              choices={gpu ? partners[a.Chipset] : type.brands.join("|")}
              value={brand}
              custom={!cpu}
              set={(v) => {
                make(v);
                if (cpu) details({});
              }}
            />
          )}
          <input type="hidden" name="brand" value={brand} />
          <input type="hidden" value={attributes} name="attributes" />
          {brand && (
            <>
              <div className="span jh-marks">
                {marks.map((m) => (
                  <img
                    key={m.path}
                    src={m.path}
                    alt={m.brand}
                    title={m.brand}
                  />
                ))}{" "}
                <strong>{brand}</strong> · {type.label}
              </div>
              {Object.keys(fields)
                .filter((k) => !gpu || k !== "Chipset")
                .map(field)}
              {gpu ? (
                <label>
                  GPU warranty *
                  <select
                    name="warranty"
                    required
                    value={warranty || ""}
                    onChange={(e) => cover(Number(e.target.value))}
                  >
                    <option value="">Select coverage</option>
                    {(pre ? [2, 3] : [12, 24, 36]).map((n) => (
                      <option key={n} value={n}>
                        {n < 12
                          ? n + " months"
                          : n / 12 + (n === 12 ? " year" : " years")}
                      </option>
                    ))}
                  </select>
                </label>
              ) : (
                <label>
                  Warranty in months · 0 if unspecified
                  <input
                    type="number"
                    min="0"
                    max="120"
                    name="warranty"
                    value={warranty}
                    onChange={(e) => cover(Number(e.target.value))}
                  />
                </label>
              )}
            </>
          )}
        </>
      )}
    </>
  );
}

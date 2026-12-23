"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

export type Skin = "fair" | "brown";
export type Body = "slim" | "curvy";

export interface TryOnOutfit {
  id: string;
  name: string;
  price?: string; // display string, e.g. "₹3,490"
}

export interface TryOnChange {
  skin: Skin;
  body: Body;
  modelId: string;
  outfit: TryOnOutfit | null;
}

export interface TryOnHeroProps {
  /** Folder (URL path) that holds models/, products/, results/. Default "/tryon". */
  assetBase?: string;
  outfits?: TryOnOutfit[];
  /** Left column. Defaults to a big "Try On" title. */
  heading?: ReactNode;
  subheading?: ReactNode;
  /** Slot for your own button(s), e.g. <a href="/shop">Shop the collection</a>. */
  cta?: ReactNode;
  defaultSkin?: Skin;
  defaultBody?: Body;
  defaultOutfitId?: string | null;
  /** Called whenever shade, size or outfit changes (analytics, add-to-cart, etc.). */
  onChange?: (state: TryOnChange) => void;
  /** Extra classes for the outer <section> (background, padding, text colour...). */
  className?: string;
}

export const DEFAULT_OUTFITS: TryOnOutfit[] = [
  { id: "sage-wrap-dress", name: "Sage Linen Wrap Dress", price: "₹3,490" },
  { id: "satin-slip", name: "Bordeaux Satin Slip", price: "₹4,290" },
  { id: "indigo-kurta-set", name: "Indigo Block-Print Kurta Set", price: "₹3,990" },
];

const SHADES: { id: Skin; label: string; color: string }[] = [
  { id: "fair", label: "Fair", color: "#F1D3BC" },
  { id: "brown", label: "Brown", color: "#A06A45" },
];

const SIZES: { id: Body; label: string; hint: string; w: number }[] = [
  { id: "slim", label: "Slim", hint: "S–M", w: 12 },
  { id: "curvy", label: "Healthy", hint: "L–XL", w: 22 },
];

const MIN_DRAPE_MS = 450;

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

function FadeImg({ src, alt, fade }: { src: string; alt: string; fade: boolean }) {
  const [on, setOn] = useState(!fade);
  useEffect(() => {
    if (!fade) return;
    const id = requestAnimationFrame(() => setOn(true));
    return () => cancelAnimationFrame(id);
  }, [fade]);
  return (
    <img
      src={src}
      alt={alt}
      draggable={false}
      className={cx(
        "absolute inset-0 h-full w-full select-none object-cover transition-opacity duration-500 ease-out",
        on ? "opacity-100" : "opacity-0",
      )}
    />
  );
}

const FRAME_H = "lg:h-[clamp(420px,calc(100svh-180px),740px)]";
const RAIL_H = "lg:max-h-[clamp(420px,calc(100svh-180px),740px)]";

export default function TryOnHero({
  assetBase = "/tryon",
  outfits = DEFAULT_OUTFITS,
  heading,
  subheading,
  cta,
  defaultSkin = "fair",
  defaultBody = "slim",
  defaultOutfitId = null,
  onChange,
  className,
}: TryOnHeroProps) {
  const base = assetBase.replace(/\/$/, "");
  const [skin, setSkin] = useState<Skin>(defaultSkin);
  const [body, setBody] = useState<Body>(defaultBody);
  const [outfitId, setOutfitId] = useState<string | null>(defaultOutfitId);
  const [showOriginal, setShowOriginal] = useState(false);
  const [hint, setHint] = useState(false);

  const modelId = `${body}-${skin}`;
  const outfit = outfits.find((o) => o.id === outfitId) ?? null;
  const wearing = !!outfit && !showOriginal;
  const target = wearing ? `${base}/results/${modelId}__${outfit!.id}.jpg` : `${base}/models/${modelId}.jpg`;

  const [shown, setShown] = useState(target);
  const [prev, setPrev] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const shownRef = useRef(target);
  const hintTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (target === shownRef.current) {
      setBusy(false);
      setFailed(false);
      return;
    }
    let dead = false;
    let drapeTimer: number | null = null;
    const started = Date.now();
    setBusy(true);
    setFailed(false);

    const finish = (ok: boolean) => {
      const wait = wearing ? Math.max(0, MIN_DRAPE_MS - (Date.now() - started)) : 0;
      drapeTimer = window.setTimeout(() => {
        if (dead) return;
        if (ok) {
          setPrev(shownRef.current);
          shownRef.current = target;
          setShown(target);
        } else {
          setFailed(true);
        }
        setBusy(false);
      }, wait);
    };

    const img = new Image();
    img.onload = () => finish(true);
    img.onerror = () => {
      if (process.env.NODE_ENV !== "production") console.warn("[TryOnHero] image not found:", target);
      finish(false);
    };
    img.src = target;

    return () => {
      dead = true;
      if (drapeTimer) window.clearTimeout(drapeTimer);
    };
  }, [target, wearing]);

  useEffect(() => {
    return () => {
      if (hintTimerRef.current) window.clearTimeout(hintTimerRef.current);
    };
  }, []);

  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  useEffect(() => {
    onChangeRef.current?.({ skin, body, modelId, outfit });
  }, [skin, body, modelId, outfit]);

  const pickOutfit = (id: string) => {
    setShowOriginal(false);
    setOutfitId((cur) => (cur === id ? null : id));
  };

  const reset = () => {
    setOutfitId(null);
    setShowOriginal(false);
    setHint(false);
    setFailed(false);
  };

  const setView = (original: boolean) => {
    if (!outfit) {
      setHint(true);
      if (hintTimerRef.current) window.clearTimeout(hintTimerRef.current);
      hintTimerRef.current = window.setTimeout(() => setHint(false), 2200);
      return;
    }
    setShowOriginal(original);
  };

  const activeShade = SHADES.find((s) => s.id === skin)!;
  const activeSize = SIZES.find((s) => s.id === body)!;
  const modelLabel = `${activeShade.label} · ${activeSize.label}`;

  return (
    <section
      className={cx(
        "relative overflow-hidden px-4 py-14 text-stone-900",
        className,
      )}
      aria-label="Virtual try-on"
    >
      <div className="mx-auto grid max-w-10xl items-center gap-10 lg:grid-cols-[minmax(280px,1fr)_auto] lg:gap-12">
        {/* EDITORIAL LEFT COLUMN */}
        <div className="flex flex-col items-center text-center lg:items-start lg:text-left">
          <span className="inline-flex items-center gap-2 rounded-full border border-stone-900/15 bg-white/75 px-3.5 py-1 text-[11px] font-medium uppercase tracking-[0.2em] text-stone-700 backdrop-blur">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-700" />
            AI Fit Studio
          </span>

          {heading ?? (
            <h1 className="mt-5 font-serif text-[clamp(52px,7.5vw,108px)] font-normal leading-[0.92] tracking-[-0.03em] text-stone-950">
              Try <br className="hidden lg:block" />
              On
            </h1>
          )}

          <p className="mt-5 max-w-[34ch] text-sm leading-relaxed text-stone-600 sm:text-[15px]">
            {subheading ?? "Shade aur fit select karo, phir kisi bhi silhouette ka live drape dekho."}
          </p>

          {cta ? <div className="mt-7 flex flex-wrap justify-center gap-3 lg:justify-start">{cta}</div> : null}

          {/* Active look summary pill */}
          <div className="mt-8 flex w-full max-w-sm items-center justify-between gap-3 rounded-2xl border border-stone-900/10 bg-white/75 px-4 py-3 backdrop-blur lg:max-w-md">
            <div className="min-w-0 text-left">
              <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-stone-400">Current Look</p>
              <p className="truncate text-sm font-medium text-stone-900">
                {outfit ? outfit.name : `${modelLabel} Base`}
              </p>
              <p className="text-xs text-stone-500">
                {modelLabel}
                {outfit?.price ? ` · ${outfit.price}` : ""}
              </p>
            </div>
            {outfit && (
              <button
                type="button"
                onClick={reset}
                className="shrink-0 rounded-full border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 transition hover:border-stone-900 hover:text-stone-950"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        {/* STAGE: [outfit rail] [hero canvas] [controls] */}
        <div className="flex flex-col items-center gap-4 lg:flex-row lg:items-start lg:justify-center lg:gap-5">
          {/* OUTFIT RAIL */}
          <div
            className={cx(
              "order-3 flex w-full snap-x gap-2.5 overflow-x-auto px-0.5 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:order-1 lg:w-[92px] lg:snap-y lg:flex-col lg:overflow-y-auto lg:overflow-x-hidden",
              RAIL_H,
            )}
            role="list"
            aria-label="Dresses and outfits"
          >
            {outfits.map((o) => {
              const active = o.id === outfitId;
              return (
                <button
                  key={o.id}
                  type="button"
                  role="listitem"
                  aria-pressed={active}
                  aria-label={o.name}
                  onClick={() => pickOutfit(o.id)}
                  title={`${o.name}${o.price ? " · " + o.price : ""}${active ? " (tap again to remove)" : ""}`}
                  className={cx(
                    "group relative w-[82px] shrink-0 snap-start overflow-hidden rounded-2xl bg-white text-left transition duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-900 lg:w-full",
                    active
                      ? "ring-2 ring-stone-950 shadow-md"
                      : "ring-1 ring-stone-900/15 hover:-translate-y-0.5 hover:ring-stone-900/40 lg:hover:translate-x-0.5 lg:hover:translate-y-0",
                  )}
                >
                  <span className="block aspect-[2/3]">
                    <img
                      src={`${base}/products/${o.id}.jpg`}
                      alt=""
                      loading="lazy"
                      draggable={false}
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                    />
                  </span>
                  {o.price && (
                    <span className="absolute inset-x-1 bottom-1 rounded-md bg-stone-950/75 px-1.5 py-0.5 text-center text-[10px] font-medium text-white backdrop-blur-sm">
                      {o.price}
                    </span>
                  )}
                  {active && (
                    <span className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full bg-stone-950 ring-2 ring-white" />
                  )}
                </button>
              );
            })}
          </div>

          {/* MODEL FRAME */}
          <div className="order-1 flex w-full flex-col items-center lg:order-2 lg:w-auto">
            <div
              className={cx(
                "relative aspect-[2/3] w-full max-w-[420px] overflow-hidden rounded-[34px] bg-stone-200 shadow-[0_45px_100px_-42px_rgba(45,30,15,0.52)] ring-1 ring-stone-900/15 lg:w-auto lg:max-w-none",
                FRAME_H,
              )}
            >
              {prev && (
                <img
                  src={prev}
                  alt=""
                  aria-hidden
                  draggable={false}
                  className="absolute inset-0 h-full w-full select-none object-cover"
                />
              )}
              <FadeImg
                key={shown}
                src={shown}
                fade={!!prev}
                alt={wearing && outfit ? `${modelLabel} model wearing ${outfit.name}` : `${modelLabel} model`}
              />

              {/* Top status badge */}
              <div className="absolute inset-x-3.5 top-3.5 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/50 bg-stone-950/65 px-3 py-1 text-[11px] font-medium text-white backdrop-blur-md">
                  <span className={cx("h-1.5 w-1.5 rounded-full", shown.includes("/results/") ? "bg-amber-300" : "bg-stone-300")} />
                  {shown.includes("/results/") ? "AI Try-On" : "Original"}
                </span>
                <span className="rounded-full border border-stone-900/10 bg-white/85 px-2.5 py-1 text-[10px] font-medium uppercase tracking-wider text-stone-800 backdrop-blur-md">
                  {modelLabel}
                </span>
              </div>

              {/* Bottom controls */}
              <div className="absolute inset-x-3.5 bottom-3.5 flex items-center justify-between gap-2">
                <div
                  className="inline-flex rounded-full border border-white/40 bg-stone-950/65 p-1 backdrop-blur-md"
                  role="group"
                  aria-label="Image view"
                >
                  {[
                    { label: "Try-on", original: false },
                    { label: "Original", original: true },
                  ].map((b) => {
                    const selected = !!outfit && showOriginal === b.original;
                    return (
                      <button
                        key={b.label}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => setView(b.original)}
                        className={cx(
                          "rounded-full px-3.5 py-1.5 text-xs font-medium transition",
                          selected ? "bg-white text-stone-950 shadow-sm" : "text-white/80 hover:text-white",
                        )}
                      >
                        {b.label}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={reset}
                  className="rounded-full border border-stone-900/15 bg-white/90 px-3.5 py-2 text-xs font-medium text-stone-900 backdrop-blur-md transition hover:bg-white"
                >
                  Reset
                </button>
              </div>

              {hint && (
                <div className="pointer-events-none absolute inset-x-0 bottom-16 flex justify-center" aria-live="polite">
                  <span className="rounded-full bg-stone-950/90 px-3.5 py-1.5 text-xs text-white shadow-lg">
                    Pehle koi outfit select karo
                  </span>
                </div>
              )}

              {busy && (
                <div
                  className="absolute inset-0 grid place-items-center bg-stone-950/20 backdrop-blur-[4px]"
                  role="status"
                  aria-live="polite"
                >
                  <span className="flex items-center gap-2.5 rounded-2xl border border-white/50 bg-white/95 px-5 py-3 font-serif text-lg text-stone-950 shadow-xl">
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-stone-300 border-t-stone-950" />
                    Draping…
                  </span>
                </div>
              )}

              {failed && !busy && (
                <div className="absolute inset-x-3.5 bottom-16 rounded-2xl border border-stone-900/15 bg-white/95 px-4 py-2.5 text-center text-[13px] text-stone-900 shadow-lg">
                  Ye look abhi available nahi hai.
                </div>
              )}
            </div>
          </div>

          {/* SHADE & SIZE DOCK */}
          <div className="order-2 flex w-full max-w-[520px] items-center justify-around gap-5 rounded-[28px] border border-stone-900/10 bg-white/80 p-4 shadow-sm backdrop-blur-md lg:order-3 lg:w-[154px] lg:flex-col lg:justify-start lg:gap-6">
            <div className="w-full">
              <h2 className="mb-3 text-center text-[10px] font-semibold uppercase tracking-[0.2em] text-stone-500">Shade</h2>
              <div className="flex justify-center gap-3">
                {SHADES.map((s) => {
                  const active = skin === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      aria-pressed={active}
                      aria-label={s.label}
                      onClick={() => setSkin(s.id)}
                      className="group flex flex-col items-center gap-1.5 focus-visible:outline-none"
                    >
                      <span
                        className={cx(
                          "h-12 w-12 rounded-full ring-offset-2 ring-offset-white transition duration-200 group-focus-visible:ring-2 group-focus-visible:ring-stone-950",
                          active ? "scale-105 ring-2 ring-stone-950" : "ring-1 ring-black/15 group-hover:ring-stone-600",
                        )}
                        style={{ background: s.color }}
                      />
                      <span className={cx("text-[11px] font-medium", active ? "text-stone-950" : "text-stone-500")}>
                        {s.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="h-12 w-px bg-stone-200 lg:h-px lg:w-full" />

            <div className="w-full">
              <h2 className="mb-3 text-center text-[10px] font-semibold uppercase tracking-[0.2em] text-stone-500">Fit</h2>
              <div className="flex justify-center gap-2">
                {SIZES.map((s) => {
                  const active = body === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setBody(s.id)}
                      className={cx(
                        "flex w-[72px] flex-col items-center gap-1 rounded-2xl border py-2.5 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-950",
                        active
                          ? "border-stone-950 bg-stone-950 text-white shadow-sm"
                          : "border-stone-200 bg-white text-stone-800 hover:border-stone-400",
                      )}
                    >
                      <svg viewBox="0 0 40 60" width="18" height="28" aria-hidden>
                        <circle cx="20" cy="8" r="5" fill={activeShade.color} />
                        <path
                          d={`M${20 - s.w / 2 - 4},18 Q${20 - s.w / 2 - 6},32 ${20 - s.w / 2 - 2},40 L16,58 L24,58 L${20 + s.w / 2 + 2},40 Q${20 + s.w / 2 + 6},32 ${20 + s.w / 2 + 4},18 Z`}
                          fill={activeShade.color}
                        />
                      </svg>
                      <span className="text-[11px] font-medium leading-none">{s.label}</span>
                      <span className={cx("text-[10px] leading-none", active ? "text-stone-300" : "text-stone-500")}>
                        {s.hint}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
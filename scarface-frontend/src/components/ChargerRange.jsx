import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { chargerRange } from "../data/chargerRangeData";
import "../styles/charger-range.css";

export default function ChargerRange() {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const selectedPowerRef = useRef(null);
  const hasMountedRef = useRef(false);
  const product = chargerRange[selectedIndex];

  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      return;
    }

    const reducedMotion = typeof window.matchMedia === "function"
      && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    selectedPowerRef.current?.scrollIntoView?.({
      behavior: reducedMotion ? "auto" : "smooth",
      block: "nearest",
      inline: "center",
    });
  }, [selectedIndex]);

  const moveSelection = (direction) => {
    setSelectedIndex((index) => (index + direction + chargerRange.length) % chargerRange.length);
  };

  const handleControlsKeyDown = (event) => {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      moveSelection(-1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      moveSelection(1);
    }
  };

  return (
    <section
      className="charger-range"
      id="gallery"
      aria-labelledby="charger-range-title"
      tabIndex={0}
      onKeyDown={handleControlsKeyDown}
    >
      <div className="charger-range-inner">
        <p className="charger-range-brand">ScarfaceEV</p>
        <h2 className="charger-range-title" id="charger-range-title">EV Charger Product Range</h2>

        <article
          className="charger-range-card"
          key={product.id}
          aria-live="polite"
          aria-label={`${product.power} ${product.category}`}
        >
          <div className="charger-range-image">
            <img
              src={product.image}
              alt={`ScarfaceEV ${product.power} ${product.category}`}
              loading="eager"
              decoding="async"
            />
          </div>
          <h3 className="charger-range-power">{product.power}</h3>
          <p className="charger-range-category">{product.category}</p>
          <p className="charger-range-description">{product.description}</p>
        </article>

        <div
          className="charger-range-controls"
          role="group"
          aria-label="Select charger power"
        >
          <button
            type="button"
            className="charger-range-arrow"
            aria-label="Previous charger"
            onClick={() => moveSelection(-1)}
          >
            <ChevronLeft size={22} aria-hidden="true" />
          </button>
          <div className="charger-range-powers">
            {chargerRange.map((item, index) => (
              <button
                key={item.id}
                ref={index === selectedIndex ? selectedPowerRef : null}
                type="button"
                className={`charger-range-power-option${index === selectedIndex ? " active" : ""}`}
                aria-label={`Show ${item.power} charger`}
                aria-pressed={index === selectedIndex}
                onClick={() => setSelectedIndex(index)}
              >
                {item.power}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="charger-range-arrow"
            aria-label="Next charger"
            onClick={() => moveSelection(1)}
          >
            <ChevronRight size={22} aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
  );
}

import { useRef, useState } from "react";
import { motion, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { brand } from "../data/brandData";
import { heroVideo } from "../data/videoAssets";

export default function Hero() {
  const reduce = useReducedMotion(), sec = useRef(), h = brand.hero;
  const small = typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(max-width:760px)").matches;
  const src = small && heroVideo.mobileSrc ? heroVideo.mobileSrc : heroVideo.src;
  const [failed, setFailed] = useState(false);
  const useVideo = !!src && !reduce && !failed;
  const { scrollYProgress } = useScroll({ target: sec, offset: ["start start", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], reduce ? ["0%", "0%"] : ["0%", "16%"]);
  const ty = useTransform(scrollYProgress, [0, 1], reduce ? [0, 0] : [0, -50]);
  return (
    <section className="hero2" id="home" ref={sec}>
      <motion.div className="hbg" style={{ y }}>
        {useVideo ? (
          <video
            muted
            loop
            playsInline
            autoPlay
            preload="metadata"
            poster={heroVideo.poster || undefined}
            onError={() => setFailed(true)}
            aria-hidden="true"
          >
            {!small && heroVideo.webm && <source src={heroVideo.webm} type="video/webm" />}<source src={src} type="video/mp4" />
          </video>
        ) : (
          <div className="kb" aria-hidden="true" />
        )}
        <div className="shade" />
      </motion.div>
      <motion.div className="wrap hc" style={{ y: ty }}>
        <motion.div className="hero-copy" initial={reduce ? false : { opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}>
          <h1>{h.title[0]}<br /><span>{h.title[1]}</span></h1>
          <p>{h.text}</p>
        </motion.div>
      </motion.div>
    </section>
  );
}

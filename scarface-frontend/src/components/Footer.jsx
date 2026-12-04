import { brand } from "../data/brandData";
import { footerLinks } from "../data/contentData";
import Logo from "./Logo";

export default function Footer() {
  const openPolicy = (policy) => (event) => {
    event.preventDefault();
    window.dispatchEvent(new CustomEvent("scarface:open-policy", { detail: policy }));
  };
  const openEnquiry = () => window.dispatchEvent(new Event("scarface:open-enquiry"));

  return (<footer><div className="wrap"><div className="g"><div><Logo /><p className="footer-description">{brand.about}</p><div className="social-links">{brand.social.map((s) => <a key={s.label} className="social-link" href={s.href} aria-label={s.label} title={s.label}><img src={s.icon} alt="" /><span>{s.label}</span></a>)}</div></div>
    {Object.entries(footerLinks).map(([t, ls]) => <div key={t}><h4>{t}</h4>{ls.map(([l, h]) => t === "Quick" ? <a key={l} href={h}>{l}</a> : <span key={l} className="footer-static-link">{l}</span>)}</div>)}</div>
    <div className="legal"><span>© {new Date().getFullYear()} {brand.name}. All rights reserved.</span><span><a href="#privacy-policy" onClick={openPolicy("privacy")}>Privacy policy</a><a href="#terms-and-conditions" onClick={openPolicy("terms")}>Terms and conditions</a><button type="button" className="footer-enquire" onClick={openEnquiry}>Enquire</button></span></div></div></footer>);
}

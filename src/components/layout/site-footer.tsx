import { DISCLAIMER } from "./disclaimer";
import { NavLink } from "./nav-link";

export function SiteFooter() {
  return (
    <footer className="mt-24 border-t border-border">
      <div className="mx-auto max-w-page px-5 py-12 md:px-12">
        <p className="font-display text-section">innerverse</p>
        <p>The universe within you.</p>
        <p className="mt-6 max-w-reading text-caption text-muted-foreground">{DISCLAIMER}</p>
        <NavLink href="/about" className="text-caption">
          해석 체계와 개인정보 안내
        </NavLink>
      </div>
    </footer>
  );
}

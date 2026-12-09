import React from 'react';
import { Link } from 'react-router-dom';
import { Compass, Globe, Instagram, Mail, MapPin } from 'lucide-react';
import { BrandLogo } from '@/components/ui/BrandLogo';

export const Footer: React.FC = () => {
  return (
    <footer className="border-t border-[#123F32]/15 bg-[#092C25] text-[#F7F5ED]">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-6">
          {/* Brand Column */}
          <div className="lg:col-span-2">
            <BrandLogo variant="navbar" tone="light" />
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-white/75">
              HotSpot helps curious explorers uncover hidden waterfalls, quiet forest trails,
              mountain viewpoints, and verified safety guidance beyond conventional tourist directories.
            </p>
            <div className="mt-5 flex items-center gap-3">
              <a
                href="#social-instagram"
                onClick={(e) => {
                  e.preventDefault();
                }}
                aria-label="HotSpot community journal"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white/80 transition hover:border-[#F49A35] hover:text-[#F49A35]"
              >
                <Instagram className="h-4 w-4" />
              </a>
              <Link
                to="/map"
                aria-label="Open interactive map"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white/80 transition hover:border-[#43A878] hover:text-[#43A878]"
              >
                <Globe className="h-4 w-4" />
              </Link>
              <Link
                to="/contact"
                aria-label="Contact HotSpot"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white/80 transition hover:border-[#F49A35] hover:text-[#F49A35]"
              >
                <Mail className="h-4 w-4" />
              </Link>
            </div>
          </div>

          {/* Explore */}
          <div>
            <h4 className="font-display text-xs font-bold uppercase tracking-wider text-[#E9BD7C]">
              Explore
            </h4>
            <ul className="mt-4 space-y-2.5 text-sm text-white/80">
              <li>
                <Link to="/explore" className="hover:text-white">
                  Hidden Spots
                </Link>
              </li>
              <li>
                <Link to="/categories" className="hover:text-white">
                  Categories
                </Link>
              </li>
              <li>
                <Link to="/map" className="hover:text-white">
                  Interactive Map
                </Link>
              </li>
              <li>
                <Link to="/districts" className="hover:text-white">
                  District Explorer
                </Link>
              </li>
            </ul>
          </div>

          {/* Plan */}
          <div>
            <h4 className="font-display text-xs font-bold uppercase tracking-wider text-[#E9BD7C]">
              Plan
            </h4>
            <ul className="mt-4 space-y-2.5 text-sm text-white/80">
              <li>
                <Link to="/planner" className="hover:text-white">
                  AI Trip Planner
                </Link>
              </li>
              <li>
                <Link to="/saved" className="hover:text-white">
                  Saved Places
                </Link>
              </li>
              <li>
                <Link to="/community" className="hover:text-white">
                  Travel Stories
                </Link>
              </li>
              <li>
                <Link to="/contributions" className="hover:text-white">
                  Suggest a Hidden Spot
                </Link>
              </li>
            </ul>
          </div>

          {/* Company */}
          <div>
            <h4 className="font-display text-xs font-bold uppercase tracking-wider text-[#E9BD7C]">
              Company
            </h4>
            <ul className="mt-4 space-y-2.5 text-sm text-white/80">
              <li>
                <Link to="/about" className="hover:text-white">
                  About HotSpot
                </Link>
              </li>
              <li>
                <Link to="/contact" className="hover:text-white">
                  Contact
                </Link>
              </li>
              <li>
                <Link to="/help" className="hover:text-white">
                  Help Centre
                </Link>
              </li>
            </ul>
          </div>

          {/* Legal */}
          <div>
            <h4 className="font-display text-xs font-bold uppercase tracking-wider text-[#E9BD7C]">
              Legal
            </h4>
            <ul className="mt-4 space-y-2.5 text-sm text-white/80">
              <li>
                <Link to="/privacy" className="hover:text-white">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link to="/terms" className="hover:text-white">
                  Terms &amp; Conditions
                </Link>
              </li>
              <li className="pt-2 text-xs text-white/55 flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-[#43A878]" />
                Coimbatore · Tamil Nadu Hub
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-white/10 pt-8 text-xs text-white/65 sm:flex-row">
          <p>&copy; {new Date().getFullYear()} HotSpot Discovery Platform. All rights reserved.</p>
          <p className="inline-flex items-center gap-1.5 font-medium text-[#E9BD7C]">
            <Compass className="h-3.5 w-3.5 text-[#F49A35]" />
            Made for the curious. Built for explorers.
          </p>
        </div>
      </div>
    </footer>
  );
};

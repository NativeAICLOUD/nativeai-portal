'use client';

import { Link } from 'react-transition-progress/next';
import { Constants } from '@/Constants';
import HeroFog from './HeroFog';
import PartnerHoverCard from '@/app/components/PartnerHoverCard';
import RotatingHeroHeadline from './RotatingHeroHeadline';

/* Editorial mobile-only hero — eyebrow, headline rotating through the two featured slogans,
   supporting paragraph, full-width CTA, secondary CTA.
   Rendered only below the md breakpoint; desktop keeps the existing hero. */
export default function MobileHomeHero() {
  return (
    <div
      className="relative isolate overflow-hidden bg-white px-5"
      style={{ paddingTop: 100 }}
    >
      {/* Blue glow drifting like fog, same as the desktop hero */}
      <HeroFog />

      {/* Eyebrow — same type as the "What we do" label further down; links to the About page */}
      <p className="m-0 mb-4 text-[14px] font-medium uppercase tracking-[0.18em] text-[#1e1e1e]">
        <Link
          href={Constants.PAGES.ABOUT_US}
          className="rounded-sm transition-colors duration-200 hover:text-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2"
        >
          About us
        </Link>
      </p>

      {/* Fixed-height slot so the buttons below don't jump when the slogan changes —
          sized to two headline lines (font-size × line-height 1.08 × 2). */}
      <div style={{ minHeight: 'calc(clamp(2.4rem, 8vw, 2.75rem) * 2.16)', marginBottom: 32 }}>
        <RotatingHeroHeadline variant="mobile" featuredOnly />
      </div>

      {/* Actions — stacked: full-width primary button, then a centred text link below it. */}
      <div className="flex flex-col items-center">
        <Link
          href={Constants.PAGES.GET_IN_TOUCH}
          className="flex h-12 w-full cursor-pointer items-center justify-center whitespace-nowrap rounded-[10px] bg-black px-5 text-[15px] font-semibold text-white transition-colors duration-200 hover:bg-[#1A1818] active:bg-[#2E2B2B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2"
        >
          Let&apos;s talk
        </Link>

        <Link
          href={Constants.PAGES.SOLUTIONS}
          className="group relative mt-5 inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-sm py-1 text-[15px] font-semibold text-[#2E2B2B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-4"
        >
          Explore our solutions
          <span
            aria-hidden="true"
            className="transition-transform duration-300 ease-out group-hover:translate-x-1 group-active:translate-x-1 motion-reduce:transition-none"
          >
            &rarr;
          </span>
          {/* underline that draws in from the left on hover */}
          <span
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 h-px origin-left scale-x-0 bg-[#2E2B2B] transition-transform duration-300 ease-out group-hover:scale-x-100 group-focus-visible:scale-x-100 motion-reduce:transition-none"
          />
        </Link>
      </div>

      {/* Claude partner badge — tap to open the partnership card. Centred under the actions. */}
      <div className="mt-8 mb-12 flex items-center justify-center">
        <PartnerHoverCard official />
      </div>
    </div>
  );
}

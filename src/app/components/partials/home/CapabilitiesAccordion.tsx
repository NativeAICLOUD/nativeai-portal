'use client';

import { useId, useState } from 'react';

export type Capability = {
  title: string;
  description: string;
  items: string[];
};

/* Shared horizontal padding — the section header uses the same value so the
   eyebrow, heading and every capability title sit on one left edge
   (CapabilitiesSection.tsx repeats it). */
const CAPABILITY_PX = 'px-5 sm:px-6 lg:px-8';

/* Below md the floating "Let's talk" pill (FloatingTalkButton, 44px wide, 8px from the
   right edge) sits over the right side of each row, so row content keeps clear of it. */
const FLOAT_CLEAR = 'max-md:pr-14';

/* Stacked accordion: rounded rows with no gap between them, alternating a
   warm neutral and white. One row open at a time; the open one takes a faint
   blue wash and grows into a roomy presentation instead of a short FAQ answer.
   No +/− control: the whole row is the toggle, and a faint tint marks hover.

   Height animates through grid-template-rows (0fr → 1fr), so the panel always
   ends at its real content height — nothing is clipped and nothing jumps. */
export default function CapabilitiesAccordion({
  capabilities,
  defaultOpenIndex = null,
}: {
  capabilities: Capability[];
  defaultOpenIndex?: number | null;
}) {
  const [openIndex, setOpenIndex] = useState<number | null>(defaultOpenIndex);
  const baseId = useId();

  return (
    <div>
      {capabilities.map((capability, i) => {
        const open = openIndex === i;
        const triggerId = `${baseId}-trigger-${i}`;
        const panelId = `${baseId}-panel-${i}`;
        // resting background + a slightly deeper hover tint (pointer devices only,
        // so the tint never sticks after a tap on touch screens)
        const rest =
          i % 2 === 0
            ? 'bg-[#FAF8F6] [@media(hover:hover)]:hover:bg-[#F4F1ED]'
            : 'bg-white [@media(hover:hover)]:hover:bg-[#FAFAF9]';

        return (
          <div
            key={capability.title}
            className={`rounded-[20px] transition-colors duration-300 ease-in-out motion-reduce:transition-none ${
              open ? 'bg-[#F5F8FF]' : rest
            }`}
          >
            <h3 className="m-0">
              <button
                type="button"
                id={triggerId}
                aria-expanded={open}
                aria-controls={panelId}
                onClick={() => setOpenIndex(open ? null : i)}
                className={`flex min-h-[60px] w-full cursor-pointer items-center rounded-[20px] py-3 text-left focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#101828] sm:min-h-[68px] lg:min-h-[74px] ${CAPABILITY_PX} ${FLOAT_CLEAR}`}
              >
                <span
                  className={`text-[19px] font-medium leading-[1.2] tracking-[-0.01em] transition-colors duration-300 ease-in-out motion-reduce:transition-none sm:text-[23px] lg:text-[27px] ${
                    open ? 'text-[#2563EB]' : 'text-[#101828]'
                  }`}
                >
                  {capability.title}
                </span>
              </button>
            </h3>

            <div
              id={panelId}
              role="region"
              aria-labelledby={triggerId}
              inert={!open}
              className={`grid transition-[grid-template-rows,opacity] duration-[400ms] ease-in-out motion-reduce:transition-none ${
                open ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
              }`}
            >
              <div className="min-h-0 overflow-hidden">
                {/* The min-height gives the open row breathing space; content sits at its foot */}
                <div
                  className={`flex min-h-[200px] items-end pb-6 pt-5 sm:min-h-[230px] sm:pb-7 lg:min-h-[260px] lg:pb-8 ${CAPABILITY_PX} ${FLOAT_CLEAR}`}
                >
                  <div className="grid w-full grid-cols-1 gap-7 md:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] md:gap-12 lg:gap-20">
                    {/* Body and list type match the "What we deliver" rows (ServicesAccordion) */}
                    <p className="m-0 max-w-[620px] text-[15px] font-normal leading-[1.65] text-[#6B7280]">
                      {capability.description}
                    </p>

                    <div>
                      <p className="m-0 mb-4 text-[12px] font-semibold uppercase tracking-[0.3em] text-[#6B7280]">
                        Core capabilities
                      </p>
                      <ul className="m-0 list-none space-y-2.5 p-0">
                        {capability.items.map((item) => (
                          <li key={item} className="text-[15px] font-normal leading-[1.5] text-[#111827]">
                            {item}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

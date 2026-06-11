'use client';

import React from 'react';

export default function InfoPage() {
  return (
    <div className="max-w-[1140px] mx-auto px-gutter py-8 flex flex-col gap-6 animate-fade-in">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-2xl bg-primary/10 flex items-center justify-center flex-shrink-0">
          <span className="material-symbols-outlined text-primary text-xl">info</span>
        </div>
        <div>
          <h1 className="font-headline-md text-xl font-bold text-on-surface font-epilogue">Information Center</h1>
          <p className="font-label-sm text-sm text-on-surface-variant">Learn how the system works.</p>
        </div>
      </div>

      <div className="flex flex-col gap-4 mt-2">
        <h2 className="font-headline-sm text-lg font-bold text-on-surface mt-2">Schedule Color Codes</h2>
        <div className="p-5 rounded-2xl bg-white border border-slate-100 shadow-soft flex flex-col gap-4">
          <div className="flex items-start gap-4">
            <div className="w-4 h-4 rounded-full bg-primary mt-1 flex-shrink-0"></div>
            <div>
              <h3 className="font-bold text-primary mb-1">Blue (Optimal Date)</h3>
              <p className="text-sm text-on-surface-variant leading-relaxed">
                The ideal review date to maximize memory retention based on the Ebbinghaus forgetting curve algorithm. Reviewing on this exact day yields the best learning efficiency.
              </p>
            </div>
          </div>
          
          <div className="w-full h-[1px] bg-slate-50"></div>
          
          <div className="flex items-start gap-4">
            <div className="w-4 h-4 rounded-full bg-[#715c00] mt-1 flex-shrink-0"></div>
            <div>
              <h3 className="font-bold text-[#715c00] mb-1">Amber (Shifted Date)</h3>
              <p className="text-sm text-on-surface-variant leading-relaxed">
                Shifted to a nearby date because your Time Manager schedule was completely full on the optimal date, or because you already had another review for the exact same topic scheduled that day.
              </p>
            </div>
          </div>

          <div className="w-full h-[1px] bg-slate-50"></div>

          <div className="flex items-start gap-4">
            <div className="w-4 h-4 rounded-full bg-error mt-1 flex-shrink-0"></div>
            <div>
              <h3 className="font-bold text-error mb-1">Red (Insufficient Time)</h3>
              <p className="text-sm text-on-surface-variant leading-relaxed">
                Unable to find any free time near the optimal date, and it was forced onto a day without available time blocks. Consider adjusting your Time Manager settings to allocate more study time.
              </p>
            </div>
          </div>
        </div>
      </div>
      
    </div>
  );
}

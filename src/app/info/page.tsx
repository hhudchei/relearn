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
        <h2 className="font-headline-sm text-lg font-bold text-on-surface mt-2">เกี่ยวกับ Relearn</h2>
        <div className="p-5 rounded-2xl bg-white border border-slate-100 shadow-soft">
          <p className="text-sm text-on-surface-variant leading-relaxed mb-3">
            <strong>Relearn</strong> คือแอปพลิเคชันที่ออกแบบมาเพื่อเป็นผู้ช่วยในการทบทวนบทเรียนอย่างมีประสิทธิภาพ
            หัวใจหลักของแอปพลิเคชันนี้คือ การจดบันทึก (Note) และการนำกลับมาทบทวนอย่างเป็นระบบ
          </p>
          <p className="text-sm text-on-surface-variant leading-relaxed font-medium">
            โดยผู้ใช้งานสามารถสร้างบันทึกได้ 2 รูปแบบ ได้แก่:
          </p>
          <ul className="list-disc pl-5 text-sm text-on-surface-variant space-y-2 mt-2 mb-4">
            <li><strong>แบบทบทวนครั้งเดียว (One-time Review):</strong> สามารถกำหนดเวลาในการทบทวนเพื่อแจ้งเตือนไม่ให้ลืมเนื้อหาที่สำคัญ</li>
            <li><strong>แบบเว้นระยะทบทวน (Spaced Repetition):</strong> การทบทวนแบบเว้นช่วงเวลา ซึ่งจะช่วยให้ผู้ใช้งานสามารถจดจำเนื้อหาได้ดียิ่งขึ้นและจดจำได้ยาวนานขึ้น</li>
          </ul>
          <p className="text-sm text-on-surface-variant leading-relaxed font-medium">
            นอกจากนี้ Relearn ยังมีฟีเจอร์การใช้งานที่ช่วยอำนวยความสะดวกเพิ่มเติม ได้แก่:
          </p>
          <ul className="list-disc pl-5 text-sm text-on-surface-variant space-y-2 mt-2">
            <li><strong>หน้าตารางเวลา (Schedule):</strong> ระบบที่จะช่วยให้คุณสามารถจัดการและดูตารางการทบทวนของคุณได้อย่างเป็นระเบียบ</li>
            <li><strong>หน้าคลังบันทึก (Library):</strong> เมื่อบันทึกเริ่มมีจำนวนมากและจำได้ไม่หมด คุณสามารถค้นหาบันทึกที่ต้องการได้อย่างรวดเร็ว โดยรองรับการค้นหาทั้งจากการพิมพ์ชื่อบันทึก และการค้นหาด้วยป้ายกำกับ (Tags)</li>
          </ul>
        </div>

        <h2 className="font-headline-sm text-lg font-bold text-on-surface mt-6">The Core Concept</h2>
        <div className="p-5 rounded-2xl bg-white border border-slate-100 shadow-soft">
          <p className="text-sm text-on-surface-variant leading-relaxed">
            <strong>Relearn</strong> is a highly intelligent learning assistant built around the science of <em>Spaced Repetition</em>. Instead of blindly forcing you to review topics on rigid intervals, Relearn actively reads your personal calendar (via the Time Manager) and intelligently shifts your study sessions to days where you actually have free time.
          </p>
        </div>

        <h2 className="font-headline-sm text-lg font-bold text-on-surface mt-6">1. Note Creation & Spaced Repetition</h2>
        <div className="p-5 rounded-2xl bg-white border border-slate-100 shadow-soft flex flex-col gap-3">
          <p className="text-sm text-on-surface-variant leading-relaxed">
            When you create a new note, you can choose between two scheduling modes:
          </p>
          <ul className="list-disc pl-5 text-sm text-on-surface-variant space-y-2">
            <li><strong>Spaced Repetition:</strong> Automatically generates a sequence of review events over the coming weeks/months. The intervals grow longer each time you review, locking the knowledge into your long-term memory.</li>
            <li><strong>One-Off Event:</strong> Creates a single, isolated event on your calendar for an immediate task or a specific deadline.</li>
          </ul>
        </div>

        <h2 className="font-headline-sm text-lg font-bold text-on-surface mt-6">2. Time Manager & Smart Shifting</h2>
        <div className="p-5 rounded-2xl bg-white border border-slate-100 shadow-soft flex flex-col gap-3">
          <p className="text-sm text-on-surface-variant leading-relaxed">
            The secret sauce of Relearn is its <strong>Smart Shifting Algorithm</strong>:
          </p>
          <ul className="list-disc pl-5 text-sm text-on-surface-variant space-y-2">
            <li><strong>Availability Awareness:</strong> You set your regular study hours (e.g. 7-8 PM on Weekdays) in the <em>Time Manager</em>. The app continuously calculates exactly how many minutes of free time you have left on any given day.</li>
            <li><strong>Tag Clash Prevention:</strong> If you try to schedule two different notes that share the <em>exact same tag</em> (e.g. &apos;Math&apos;) on the exact same day, the system will actively prevent them from clashing to avoid mental fatigue.</li>
            <li><strong>Dynamic Shifting:</strong> If your ideal review day is fully booked, or if it has a Tag Clash, the algorithm will automatically shift the review to an adjacent day (+/- 1 day) that is completely free.</li>
          </ul>
        </div>

        <h2 className="font-headline-sm text-lg font-bold text-on-surface mt-6">3. Schedule Color Codes</h2>
        <div className="p-5 rounded-2xl bg-white border border-slate-100 shadow-soft flex flex-col gap-4">
          <div className="flex items-start gap-4">
            <div className="w-4 h-4 rounded-full bg-primary mt-1 flex-shrink-0"></div>
            <div>
              <h3 className="font-bold text-primary mb-1">Blue (Optimal Date)</h3>
              <p className="text-sm text-on-surface-variant leading-relaxed">
                The ideal review date to maximize memory retention. Reviewing on this exact day yields the best learning efficiency.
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

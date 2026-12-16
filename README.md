# Relearn

**Smart notes for smarter learning.** Relearn is a mobile-first web application built with Next.js, TypeScript, Tailwind CSS, and Supabase that combines distraction-free note taking with **Ebbinghaus Forgetting Curve spaced repetition** and **time-aware smart scheduling**.

> **Relearn** คือเว็บแอปพลิเคชันแบบ Mobile-first สำหรับช่วยจดบันทึกและจัดตารางทบทวนบทเรียนอย่างเป็นระบบ โดยผสานอัลกอริทึม Spaced Repetition เข้ากับตารางเวลาว่างของผู้ใช้โดยอัตโนมัติ

---

## Using Relearn

Relearn is open for anyone to use:

- **Create an Account (Cloud Sync):** Sign up on `/login` with your email and password to sync your notes, tags, study routines, schedule, and analytics securely via Supabase.
- **Guest Mode:** Click **Continue as Guest** on `/login` to try the app immediately — data stays locally in your browser's `localStorage`.

---

## Features

- **Daily Review Dashboard (`/`)**: Shows notes due or overdue today in a Bento grid with one-click completion and daily study quotes.
- **Spaced Repetition & One-off Notes (`/create/manual`, `/create/review`)**:
  - **Spaced Repetition**: Automatically generates 5 review milestones using an Ebbinghaus forgetting curve (`R(t) = e^(-t/S)`), supporting both **Forward** and **Backward (deadline-driven)** planning with `Easy`, `Medium`, and `Hard` difficulty presets.
  - **One-off Review**: Schedule a single review event for a specific date and time.
- **Rich-Text Note Editor (`/library/[id]`)**: Distraction-free note editor with formatting toolbar, tag management, and live milestone preview calendar.
- **Time-Aware Smart Scheduling (`/time-manager`, `/schedule`)**:
  - Define recurring **Weekly Routines** and **One-off Free Time** slots.
  - Automatically places reviews into available free slots, shifts reviews within a configurable window when a day is full or has a same-note clash, and flags insufficient-time warnings.
  - View and check off sessions in **Month**, **Week**, or **Day** calendar views.
- **Analytics (`/stats`)**: Daily streak, review completion rate, library breakdown, overdue health, subject distribution, and a 12-week study consistency heatmap.
- **Tag Manager (`/tags`)**: Organize topics with Material Symbols icons, preset theme colors, or a custom hex color picker.
- **Accessibility & Customization (`/settings`)**: Light/Dark mode, **High Contrast** mode, and tunable scheduler parameters (Target Retention `60–95%`, Date Shift Window `±0–7 days`, Review Duration `5–120 min`).

---

## Tech Stack

| Category | Technology |
| --- | --- |
| Framework | [Next.js 16](https://nextjs.org/) (App Router, Turbopack) |
| UI Library | [React 19](https://react.dev/) |
| Language | [TypeScript 5](https://www.typescriptlang.org/) |
| Styling | [Tailwind CSS v4](https://tailwindcss.com/) |
| Backend / Auth | [Supabase](https://supabase.com/) (`@supabase/supabase-js`) + `localStorage` Guest Mode |
| Icons & Fonts | Google Fonts (`Epilogue`, `Lexend`, `Material Symbols Outlined`) |

---

## Architecture & Project Structure

Relearn is a client-driven Next.js App Router application organized into three layers:

1. **Shell & Theme (`layout.tsx`, `AppShell.tsx`, `globals.css`)**: Persistent header, slide-out drawer, mobile bottom navigation bar, toast notifications, and Light / Dark / High Contrast themes.
2. **Pages (`src/app/**/page.tsx`)**: Route-based views for dashboard, library, rich-text editor, calendar schedule, time manager, stats, tags, settings, info center, and trash.
3. **Core Utilities (`src/utils/`)**: Unified data adapter (`db.ts`), Ebbinghaus time-aware scheduler (`scheduler.ts`), shared date/time helpers (`dateTime.ts`), and centralized tag styling (`tagStyles.ts`).

```text
├── src/
│   ├── app/
│   │   ├── create/
│   │   │   ├── manual/         # Create one-off or spaced repetition note
│   │   │   └── review/         # Schedule standalone review for an existing note
│   │   ├── info/               # Information Center (TH / EN guide)
│   │   ├── library/
│   │   │   ├── [id]/           # Rich-text note editor & scheduling config
│   │   │   └── page.tsx        # Searchable & filterable note library
│   │   ├── login/              # Account sign-up, login & Guest Mode entry
│   │   ├── schedule/           # Month / Week / Day study calendar
│   │   ├── settings/           # Profile, Theme, High Contrast & Scheduler settings
│   │   ├── stats/              # Analytics & 12-week consistency heatmap
│   │   ├── tags/               # Tag Manager with custom color wheel
│   │   ├── time-manager/       # Weekly routines & one-off free time slots
│   │   ├── trash/              # Soft-deleted notes recovery & purge
│   │   ├── globals.css         # Tailwind v4 theme, dark mode & high-contrast styles
│   │   ├── layout.tsx          # Root layout, fonts & AppShell wrapper
│   │   └── page.tsx            # Daily Review dashboard
│   ├── components/
│   │   └── AppShell.tsx        # Persistent header, drawer, bottom nav & toast context
│   └── utils/
│       ├── dateTime.ts         # Shared local date & 12-hour time formatting helpers
│       ├── db.ts               # Unified Supabase + localStorage data adapter
│       ├── scheduler.ts        # Ebbinghaus forgetting curve & time-aware placement engine
│       └── tagStyles.ts        # Centralized tag color & badge styling helpers
├── next.config.ts              # Next.js configuration
└── package.json                # Dependencies & scripts
```

---

## Copyright & Usage (All Rights Reserved)

Copyright © 2026 **hhudchei**. All Rights Reserved.

This repository is made public **solely for viewing, learning, and educational reference**. You may read the source code to study how the application is built, but you may **not** copy, modify, redistribute, self-host, or use any part of this project for personal or commercial purposes without explicit prior written permission from the author.

> ซอร์สโค้ดใน repository นี้เปิดเผยเป็นสาธารณะ**เพื่อการอ่านและศึกษาเท่านั้น** สงวนลิขสิทธิ์ทั้งหมด (All Rights Reserved) ห้ามคัดลอก ดัดแปลง นำไป deploy เอง หรือเผยแพร่ต่อไม่ว่ากรณีใดๆ โดยไม่ได้รับอนุญาตเป็นลายลักษณ์อักษรจากผู้พัฒนา

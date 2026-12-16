# Relearn

**Smart notes for smarter learning.** Relearn is a mobile-first web application built with Next.js, TypeScript, Tailwind CSS, and Supabase that combines distraction-free note taking with **Ebbinghaus Forgetting Curve spaced repetition** and **time-aware smart scheduling**.

> **Relearn** คือเว็บแอปพลิเคชันแบบ Mobile-first สำหรับช่วยจดบันทึกและจัดตารางทบทวนบทเรียนอย่างเป็นระบบ โดยผสานอัลกอริทึม Spaced Repetition เข้ากับตารางเวลาว่างของผู้ใช้โดยอัตโนมัติ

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
- **Dual Storage Mode (`/login`)**:
  - **Guest Mode**: Works immediately with zero backend setup using browser `localStorage`.
  - **Cloud Mode**: Syncs notes, tags, events, routines, and stats via **Supabase Auth & PostgreSQL**.

---

## Tech Stack

| Category | Technology |
| --- | --- |
| Framework | [Next.js 16](https://nextjs.org/) (App Router, Turbopack) |
| UI Library | [React 19](https://react.dev/) |
| Language | [TypeScript 5](https://www.typescriptlang.org/) |
| Styling | [Tailwind CSS v4](https://tailwindcss.com/) |
| Backend / Auth | [Supabase](https://supabase.com/) (`@supabase/supabase-js`) + `localStorage` fallback |
| Icons & Fonts | Google Fonts (`Epilogue`, `Lexend`, `Material Symbols Outlined`) |

---

## Getting Started

### Prerequisites

- **Node.js** 20+ (LTS recommended)
- **npm** (or compatible package manager)
- *(Optional)* A [Supabase](https://supabase.com/) project if you want Cloud Mode authentication and sync.

### 1. Clone the repository

```bash
git clone https://github.com/angonny/relearn.git
cd relearn
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables (optional)

Copy `.env.example` to `.env.local`:

```bash
cp .env.example .env.local
```

Fill in your Supabase credentials in `.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
```

> **Note:** If you skip this step or leave the variables empty, Relearn automatically runs in **Guest Mode** using `localStorage`.

### 4. Run the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser. Click **Continue as Guest (No Login)** on `/login` to explore immediately.

---

## Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Next.js development server |
| `npm run build` | Create an optimized production build |
| `npm run start` | Start the production server |
| `npm run lint` | Run ESLint across the codebase |

---

## Supabase Database Tables (Cloud Mode)

When running in Cloud Mode (`supabase`), the application expects the following tables with Row Level Security (RLS) scoped by `user_id`:

- `notes` — study notes, difficulty, spaced repetition state (`repetitions`, `easeFactor`, `previousInterval`, `next_review_date`, `scheduling_type`, soft-delete flags)
- `tags` — user study tags (`name`, `icon`, `color`)
- `events` — scheduled manual and review calendar events (`title`, `type`, `date`, `time`, `tags`, `note_id`, `completed`, `time_warning`, `time_shifted`)
- `stats` — streak, longest streak, weekly goal hours, and study sessions
- `routines` — recurring weekly free-time blocks (`label`, `dayOfWeek`, `startTime`, `endTime`)
- `special_free_times` — one-off free-time slots (`label`, `date`, `startTime`, `endTime`)

---

## Project Structure

```text
├── public/                     # Static assets
├── src/
│   ├── app/
│   │   ├── create/
│   │   │   ├── manual/         # Create one-off or spaced repetition note
│   │   │   └── review/         # Schedule standalone review for an existing note
│   │   ├── info/               # Information Center (TH / EN guide)
│   │   ├── library/
│   │   │   ├── [id]/           # Rich-text note editor & scheduling config
│   │   │   └── page.tsx        # Searchable & filterable note library
│   │   ├── login/              # Supabase Auth & Guest Mode entry
│   │   ├── schedule/           # Month / Week / Day study calendar
│   │   ├── settings/           # Profile, Theme, High Contrast & Scheduler settings
│   │   ├── stats/              # Analytics & 12-week consistency heatmap
│   │   ├── tags/               # Tag Manager with custom color wheel
│   │   ├── time-manager/       # Weekly routines & one-off free time slots
│   │   ├── trash/              # Soft-deleted notes recovery & purge
│   │   ├── globals.css         # Tailwind v4 theme, dark mode & high-contrast overrides
│   │   ├── layout.tsx          # Root layout, fonts & AppShell wrapper
│   │   └── page.tsx            # Daily Review dashboard
│   ├── components/
│   │   └── AppShell.tsx        # Persistent header, drawer, bottom nav & toast context
│   └── utils/
│       ├── db.ts               # Unified Supabase + localStorage data adapter
│       └── scheduler.ts        # Ebbinghaus forgetting curve & time-aware placement engine
├── .env.example                # Environment variable template
├── CONTRIBUTING.md             # Contribution guidelines
├── next.config.ts              # Next.js configuration
└── package.json                # Dependencies & scripts
```

---

## Contributing

Contributions are welcome! Please read [CONTRIBUTING.md](CONTRIBUTING.md) before submitting a pull request.

## License

No license file is currently included in this repository. Please add a `LICENSE` file (e.g., MIT) before publishing publicly.

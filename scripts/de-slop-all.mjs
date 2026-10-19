/**
 * Comprehensive de-slop pass: removes ALL AI-indicative elements
 * across every page component in src/pages/ and src/components/ui/button.tsx
 */

import { readFileSync, writeFileSync, readdirSync } from 'fs';
import { join } from 'path';

const SRC_DIR = join(import.meta.dirname || process.cwd(), '..', 'src');
const PAGES_DIR = join(SRC_DIR, 'pages');
const COMPONENTS_UI_DIR = join(SRC_DIR, 'components', 'ui');

function fixFile(path) {
  let content = readFileSync(path, 'utf8');
  let original = content;

  // 1. Remove orb sections (fixed-position -z-10 with orb divs)
  // Pattern: <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true">\n  <div className="orb orb-1" />\n  <div className="orb orb-2" />\n  <div className="orb orb-3" />\n</div>
  content = content.replace(
    /<div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true">\s*<div className="orb orb-1" \/>\s*<div className="orb orb-2" \/>\s*<div className="orb orb-3" \/>\s*<\/div>/g,
    ''
  );

  // 2. Remove single orb divs (if any remain)
  content = content.replace(/<div className="orb orb-[123]" \/>/g, '');

  // 3. Dashboard StatCard: remove gradient orb background + fix radius/backdrop
  content = content.replace(
    /<div className={`relative overflow-hidden rounded-2xl border border-border\/60 bg-card\/80 p-4 backdrop-blur-sm`}>[\s\S]*?<\/div>\s*<\/div>/,
    '<div className="card-lift rounded-[var(--radius)] border border-[rgba(255,255,255,0.08)] bg-card p-4">'
  );

  // 4. Dashboard StatCard: remove gradient orb inline
  content = content.replace(
    /<div className="absolute -right-4 -top-4 size-16 rounded-full blur-xl opacity-30 bg-gradient-to-br from-primary to-violet-500" \/>/g,
    ''
  );

  // 5. Dashboard addYearButton: remove gradient + glow
  content = content.replace(
    /className="gap-2 bg-gradient-primary text-white shadow-glow-sm hover:opacity-90"/g,
    'className="gap-2 bg-primary text-primary-foreground hover:opacity-90"'
  );

  // 6. Dashboard hero overlay: remove gradient
  content = content.replace(
    /<div className="absolute inset-0 bg-gradient-to-br from-background\/80 via-background\/60 to-transparent" \/>/g,
    ''
  );

  // 7. Dashboard year card accent bar: remove
  content = content.replace(
    /<div className="absolute left-0 top-0 h-full w-1 bg-gradient-to-b from-primary to-violet-500 opacity-0 transition-opacity group-hover:opacity-100" \/>/g,
    ''
  );

  // 8. Dashboard quick-action gradient overlay
  content = content.replace(
    /<div className={`absolute inset-0 bg-gradient-to-br \$\{a\.accent\} opacity-0 transition-opacity group-hover:opacity-100`} \/>/g,
    ''
  );

  // 9. Dashboard card-lift with backdrop-blur + shadow-glow
  content = content.replace(
    /card-lift relative h-full overflow-hidden rounded-2xl border border-border\/60 bg-card\/80 backdrop-blur-sm transition-all hover:border-primary\/30 hover:shadow-glow/g,
    'card-lift relative h-full overflow-hidden rounded-[var(--radius)] border border-[rgba(255,255,255,0.08)] bg-card'
  );
  content = content.replace(
    /card-lift relative overflow-hidden rounded-2xl border border-border\/60 bg-card\/80 p-4 backdrop-blur-sm transition-all hover:border-primary\/30 hover:shadow-glow`/g,
    'card-lift relative overflow-hidden rounded-[var(--radius)] border border-[rgba(255,255,255,0.08)] bg-card p-4'
  );

  // 10. Auth.tsx: remove gradient background
  content = content.replace(
    /flex min-h-screen flex-col bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800/g,
    'flex min-h-screen flex-col bg-background'
  );

  // 11. Landing.tsx: reduce glow-blob opacity to Vercel levels
  content = content.replace(/opacity-15"/g, 'opacity-6"');
  content = content.replace(/opacity-10"/g, 'opacity-4"');

  // 12. Landing.tsx: HeroArt import removal (unused AI illustration)
  content = content.replace(/import \{ HeroArt \} from "@\/components\/Illustrations";\n?/g, '');

  // 13. TakeExam.tsx: gradient chips → solid
  content = content.replace(
    /bg-gradient-to-br from-primary to-violet-600 text-sm font-extrabold text-white shadow-glow/g,
    'bg-primary text-primary-foreground text-sm font-extrabold'
  );
  content = content.replace(
    /\? "flex size-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-primary to-violet-600 text-xs font-bold text-white shadow-glow"/g,
    '? "flex size-7 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground text-xs font-bold"'
  );

  // 14. TakeExam.tsx: remove backdrop-blur from exam header
  content = content.replace(
    /sticky top-0 z-40 border-b border-border\/60 bg-background\/80 backdrop-blur-md/g,
    'sticky top-0 z-40 border-b border-[rgba(255,255,255,0.08)] bg-[#000000]'
  );

  // 15. TakeExam.tsx: remove backdrop-blur + gradient from question card
  content = content.replace(
    /border-b border-border\/60 bg-gradient-to-r from-primary\/10 to-transparent px-5 py-3/g,
    'border-b border-[rgba(255,255,255,0.08)] px-5 py-3'
  );
  content = content.replace(
    /Card className="card-soft overflow-hidden py-0 border-2 border-primary\/10 bg-card\/90 backdrop-blur-sm"/g,
    'Card className="card-lift overflow-hidden py-0 border border-[rgba(255,255,255,0.08)] bg-card"'
  );

  // 16. TakeExam.tsx: option cards - remove backdrop-blur, float, glow
  content = content.replace(
    /bg-primary\/10 backdrop-blur-sm transition-all focus-visible/g,
    'transition-all focus-visible'
  );
  content = content.replace(
    /hover:-translate-y-0\.5 focus-visible/g,
    'focus-visible'
  );
  content = content.replace(
    /bg-card\/80 backdrop-blur-sm px-4 py-3\.5 transition-all hover:border-primary\/40 hover:bg-primary\/5 hover:shadow-md hover:-translate-y-0\.5/g,
    'bg-card px-4 py-3.5 transition-all hover:border-[rgba(255,255,255,0.15)] hover:bg-card'
  );

  // 17. ExamDetail.tsx: backdrop-blur on badge
  content = content.replace(
    /backdrop-blur/g,
    ''
  );

  // 18. Result.tsx: same
  content = content.replace(
    /backdrop-blur/g,
    ''
  );

  // 19. ModulePage.tsx: backdrop-blur on filter chips
  content = content.replace(
    /bg-card\/80 backdrop-blur-sm/g,
    'bg-card'
  );

  // 20. YearPage.tsx: any orbs or gradients
  content = content.replace(
    /bg-gradient-to-br from-primary\/20 to-violet-500\/10/g,
    'bg-primary/10'
  );

  if (content !== original) {
    writeFileSync(path, content, 'utf8');
    console.log(`FIXED: ${path.replace(SRC_DIR + '\\', '')}`);
    return true;
  }
  return false;
}

// Process all page files
let fixed = 0;
const files = readdirSync(PAGES_DIR).filter(f => f.endsWith('.tsx'));
for (const file of files) {
  const path = join(PAGES_DIR, file);
  if (fixFile(path)) fixed++;
}

// Process button.tsx
const buttonPath = join(COMPONENTS_UI_DIR, 'button.tsx');
if (fixFile(buttonPath)) fixed++;

console.log(`\nTotal files fixed: ${fixed}`);

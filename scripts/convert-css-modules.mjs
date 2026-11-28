import { readFileSync, writeFileSync, unlinkSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const src = path.join(root, "src");

const files = [
  { tsx: "app/landing/LandingPage.tsx", css: "app/landing/LandingPage.module.css", prefix: "lp", map: { page: "page" } },
  { tsx: "components/landing/LandingNav.tsx", css: "components/landing/LandingNav.module.css", prefix: "ln" },
  { tsx: "components/landing/LandingHero.tsx", css: "components/landing/LandingHero.module.css", prefix: "lh" },
  { tsx: "components/landing/DashboardMockup.tsx", css: "components/landing/DashboardMockup.module.css", prefix: "dm" },
  { tsx: "components/landing/LandingFeaturesBar.tsx", css: "components/landing/LandingFeaturesBar.module.css", prefix: "lf" },
  { tsx: "components/landing/LandingPracticeSection.tsx", css: "components/landing/LandingPracticeSection.module.css", prefix: "lpr" },
  { tsx: "components/landing/PracticeChartMockup.tsx", css: "components/landing/PracticeChartMockup.module.css", prefix: "pc" },
  { tsx: "components/landing/LandingFooter.tsx", css: "components/landing/LandingFooter.module.css", prefix: "lft" },
];

function camelToKebab(name) {
  return name.replace(/([a-z])([A-Z])/g, "$1-$2").toLowerCase();
}

for (const file of files) {
  const tsxPath = path.join(src, file.tsx);
  const cssModulePath = path.join(src, file.css);
  const cssPath = cssModulePath.replace(".module.css", ".css");
  const prefix = file.prefix;

  let css = readFileSync(cssModulePath, "utf8");
  const classNames = new Set();
  for (const match of css.matchAll(/\.([a-zA-Z_][\w-]*)/g)) {
    classNames.add(match[1]);
  }
  for (const match of css.matchAll(/\.([a-zA-Z_][\w-]*)\[/g)) {
    classNames.add(match[1]);
  }

  const sorted = [...classNames].sort((a, b) => b.length - a.length);
  for (const name of sorted) {
    const globalClass = `${prefix}-${camelToKebab(name)}`;
    const re = new RegExp(`\\.${name}(?![\\w-])`, "g");
    css = css.replace(re, `.${globalClass}`);
  }
  writeFileSync(cssPath, css);

  let tsx = readFileSync(tsxPath, "utf8");
  tsx = tsx.replace(/import styles from "\.\/([^"]+)\.module\.css";/, 'import "./$1.css";');
  for (const name of classNames) {
    const globalClass = `${prefix}-${camelToKebab(name)}`;
    const re = new RegExp(`styles\\.${name}\\b`, "g");
    tsx = tsx.replace(re, `"${globalClass}"`);
  }
  writeFileSync(tsxPath, tsx);
  unlinkSync(cssModulePath);
}

console.log("Converted CSS modules to global classes.");
#!/usr/bin/env python3
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent / "src"

FILES = [
    ("app/landing/LandingPage.tsx", "app/landing/LandingPage.module.css", "lp"),
    ("components/landing/LandingNav.tsx", "components/landing/LandingNav.module.css", "ln"),
    ("components/landing/LandingHero.tsx", "components/landing/LandingHero.module.css", "lh"),
    ("components/landing/DashboardMockup.tsx", "components/landing/DashboardMockup.module.css", "dm"),
    ("components/landing/LandingFeaturesBar.tsx", "components/landing/LandingFeaturesBar.module.css", "lf"),
    ("components/landing/LandingPracticeSection.tsx", "components/landing/LandingPracticeSection.module.css", "lpr"),
    ("components/landing/PracticeChartMockup.tsx", "components/landing/PracticeChartMockup.module.css", "pc"),
    ("components/landing/LandingFooter.tsx", "components/landing/LandingFooter.module.css", "lft"),
]


def camel_to_kebab(name: str) -> str:
    return re.sub(r"([a-z])([A-Z])", r"\1-\2", name).lower()


for tsx_rel, css_rel, prefix in FILES:
    tsx_path = ROOT / tsx_rel
    css_module = ROOT / css_rel
    css_path = css_module.with_suffix("").with_suffix(".css")

    css = css_module.read_text()
    class_names = set(re.findall(r"\.([a-zA-Z_][\w-]*)", css))

    for name in sorted(class_names, key=len, reverse=True):
        global_class = f"{prefix}-{camel_to_kebab(name)}"
        css = re.sub(rf"\.{re.escape(name)}(?![\w-])", f".{global_class}", css)

    css_path.write_text(css)

    tsx = tsx_path.read_text()
    tsx = re.sub(
        r'import styles from "\./([^"]+)\.module\.css";',
        r'import "./\1.css";',
        tsx,
    )
    for name in class_names:
        global_class = f'{prefix}-{camel_to_kebab(name)}'
        tsx = re.sub(
            rf"styles\.{re.escape(name)}\b",
            f'"{global_class}"',
            tsx,
        )
        tsx = re.sub(
            rf"styles\['{re.escape(name)}'\]",
            f'"{global_class}"',
            tsx,
        )

    tsx_path.write_text(tsx)
    css_module.unlink()

print("Converted CSS modules to global classes.")
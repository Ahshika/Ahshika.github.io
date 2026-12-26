<div align="center">

# ah://cosmos

**The portfolio of Ahmed Hassan Mostafa, compiled into a universe.**

[**ahshika.github.io**](https://ahshika.github.io) · [CV (EN)](https://ahshika.github.io/cv/Ahmed-Hassan-CV-EN.pdf) · [CV (AR)](https://ahshika.github.io/cv/Ahmed-Hassan-CV-AR.pdf)

<a href="https://ahshika.github.io"><img src="og.png" width="860" alt="ah://cosmos — portfolio preview"></a>

</div>

## The idea

The page is a small universe drawn in real time, made of code characters:

- **A sun carries the name.** The landing is one big star whose surface is a sphere of code glyphs, with a corona of symbols streaming away from it. My name and a short introduction sit on it.
- **Four galaxies orbit it: AI, Web, Desktop and Mobile.** Each spiral is drawn from the languages and libraries of the projects inside it.
- **Every planet is a program.** Click a galaxy and the camera flies into it; each planet's size follows its real code size on GitHub, and its moons follow its automated-test count. Click a planet to open its file: what it does, platforms, stack, test numbers and links.
- **Deep links:** `#galaxy-web` opens a galaxy, `#planet-fixtrack` opens a program directly. `Esc` steps back out.
- **Skills are constellations**, one per field; pointing at a tool lights its star.
- **Software only.** Games have their own portfolio at [ahshika.github.io/games](https://ahshika.github.io/games/).

A hand-written Canvas 2D 3D engine (perspective camera, glyph atlas), no frameworks. It pauses when not visible, respects *reduce motion*, and works from a 320 px phone up to a 2560 px monitor, with keyboard-reachable buttons that follow the 3D scene.

## Inside

| File | What it is |
|---|---|
| `index.html` | The page structure and content (strict Content-Security-Policy, no inline script or style) |
| `assets/css/cosmos.css` | All styles |
| `assets/js/intro-gate.js` | Sends a fresh visit to the intro film once; the film ends on the page it came from. Also used by the games portfolio (`/games/` and `/gamers-room/`) |
| `assets/js/main.js` | Start-up: intro, data loading, wiring of every part |
| `assets/js/universe.js` | The sun, galaxies and planets: layout, drawing, camera flights, navigation |
| `assets/js/space3d.js` | The small 3D engine: camera projection, render loop, glyph atlas |
| `assets/js/cards.js` | A program's file (the card shown when a planet opens) |
| `assets/js/constellations.js` | The skills section |
| `assets/js/fx.js` | Intro, star background, reveal-on-scroll, pointer light |
| `assets/js/data.js` · `util.js` | Loading `projects.json` / `stats.json`; shared helpers (escaping, safe links) |
| `data/projects.json` | The projects shown on the page (software only) |
| `tools/validate-portfolio.mjs` + `.github/workflows/validate.yml` | Checks every change: valid data, no game, no duplicate, no hard-coded project list |
| `cv/` | My CV as PDF, in English and Arabic |
| `og.png` | Link-preview image for LinkedIn and other sites |
| `cv-src/` | HTML sources of the CV, used to render the PDFs |
| `tools/update_cv.py` + `.github/workflows/update-cv.yml` | Daily job that adds new public repos to the CV and re-renders the PDFs |

## Stays up to date by itself

- **Portfolio:** the projects live in `data/projects.json`. My automation keeps it current (new releases, versions, platforms, download links) by opening pull requests here, only for projects I approved as **software**. The page no longer adds repositories by itself, so a game or an unfinished repo can never appear here.
- **Test counts:** a GitHub Action (`update-stats.yml`, every 6 hours) runs `tools/count_tests.py`, which downloads every public repo and counts its automated tests: unit/integration tests in Java, Kotlin, Dart, Python, JS/TS, C#, Go and Rust, plus Grafana k6 load tests (one per k6 scenario). The results go to `stats.json`; the page uses it for each project's **Tests** value and the **Automated tests** total, and `tools/update_cv_tests.py` writes the same numbers into both CVs (every `<span data-tests="Repo">` in `cv-src/`) and re-renders the PDFs when one changes.
- **Platforms:** the **Platforms** figure is collected from the projects' *Platform* values, and new repos get a platform guessed from their topics, so the number stays right as projects are added.
- **CV:** a GitHub Action runs every day at 06:00 UTC. It adds new repos to both the English and Arabic CV, re-renders the PDFs with headless Chrome and publishes them. It can also be run by hand from the **Actions** tab.

Fonts come from Google Fonts (Unbounded, Manrope, JetBrains Mono). Everything else is hand-written, without frameworks.

## Contact

**Ahmed Hassan Mostafa** · AI & Automation Developer · Alexandria, Egypt
[ahmedhassanshika655@gmail.com](mailto:ahmedhassanshika655@gmail.com) · [LinkedIn](https://www.linkedin.com/in/ahmed-hassan-3098623ba/) · [GitHub](https://github.com/Ahshika) · [Facebook](https://www.facebook.com/share/1A5x9FKDWw/) · [AXYRA group](https://www.facebook.com/groups/1161180130103931) · [Instagram](https://www.instagram.com/axyra.tech/)

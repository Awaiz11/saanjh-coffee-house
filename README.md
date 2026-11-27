# Saanjh Coffee House

A five page 3D website for a fictional coffee house in Lahore. It is a concept project, not a real business.

## Pages

- **Home**: a painted cup that turns and changes view as you scroll
- **Menu**: ten drinks and bakes, each modelled in 3D, with cards that flip
- **Our story**: cherry, roast, grind and pour over, with a roast slider and grind picker
- **Gallery**: a 3D café you can look around, with day and evening light
- **Reserve**: a demo booking form where the table is laid for the number of guests

## How it is built

Plain HTML, CSS and JavaScript with a small WebGL2 renderer written for this site. No frameworks, no 3D libraries, no model files and no image files: every object and pattern is generated in code. Fonts load from Google Fonts.

## Run it

Open `index.html` in a browser. There is nothing to install or build.

## Change it

| What | Where |
| --- | --- |
| Menu items, prices, roast and grind text | `js/content.js` |
| Headings, page text, footer credit | `index.html` |
| Colours and layout | `css/style.css` |
| 3D objects | `js/models.js` |
| Camera angles and animation | `js/scenes.js` |

Adding a new menu item also needs a 3D model for it in `js/models.js` (`menuModel`).

## Put it online

Upload the folder to Vercel, Netlify or GitHub Pages as a static site. No build command is needed.

## Notes

- The booking form is a demo. Nothing is sent or saved.
- Prices, address and opening hours are made up for the concept.
- Needs a browser with WebGL2.

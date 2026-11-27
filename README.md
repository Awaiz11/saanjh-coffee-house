# Saanjh Coffee House

A five page 3D website for a fictional coffee house in Lahore. It is a concept project, not a real business.

## Pages

- **Home**: a painted cup that turns as you scroll, house favourites, a day at the café, the pottery, beans on the shelf and common questions
- **Menu**: ten drinks and bakes modelled in 3D, plus the rest of the counter as a price list
- **Our story**: cherry, roast, grind and pour over, with a roast slider, grind picker, home brew guide and coffee words
- **Gallery**: a 3D café you can look around, with day and evening light, and pictures of each corner
- **Reserve**: a demo booking form where the table is laid for the number of guests

## On phones

Phones get their own layout instead of a squeezed desktop one: a tab bar under the thumb, shelves you swipe, a menu list where a tap opens the dish in 3D, and a story that moves step by step with tabs.

## How it is built

Plain HTML, CSS and JavaScript with a small WebGL2 renderer written for this site. No frameworks, no 3D libraries and no model files: every object and pattern is generated in code. The still pictures in `img/` are renders of those same models. Fonts load from Google Fonts.

## Run it

Open `index.html` in a browser. There is nothing to install or build.

## Change it

| What | Where |
| --- | --- |
| Menu items, price lists, hours, beans, questions, brew guide | `js/content.js` |
| Headings, page text, footer credit | `index.html` |
| Colours and layout | `css/style.css` |
| 3D objects | `js/models.js` |
| Camera angles and animation | `js/scenes.js` |

Adding a new menu item also needs a 3D model for it in `js/models.js` (`menuModel`).

After changing a model or colour, re-make the pictures with `python3 tools/render-images.py` (needs Python with Playwright and Chrome). Pass picture names to re-make only those, for example `python3 tools/render-images.py pottery`.

## Put it online

Upload the folder to Vercel, Netlify or GitHub Pages as a static site. No build command is needed.

## Notes

- The booking form is a demo. Nothing is sent or saved.
- "Open now" is worked out from the time in Lahore and the made-up opening hours.
- Prices, address and opening hours are made up for the concept.
- Needs a browser with WebGL2.

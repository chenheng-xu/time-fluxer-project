# Time Fluxer: project page

Project page of **Causal in Time, Circular in Space for High-Dimensional Time Series Forecasting**
(Chenheng Xu, Dan Wu, Ying Nian Wu, Yixin Zhu).

| File | Content |
|---|---|
| `index.html`, `style.css` | the page; no build step and no dependencies |
| `demo.js` | the demo: maps, slider and line charts |
| `demo/` | forecasts of the trained models, computed in advance |
| `assets/` | figures of the paper as PNG |

Preview: `python3 -m http.server` in this folder, then open <http://localhost:8000>.

**Links.** The arXiv button is marked "soon". When the paper is there, replace the `<span class="btn soon">` in
`index.html` by `<a class="btn" href="...">` and drop the small note.

**Demo data.** `demo/solar_<i>.bin` holds window `i` of Solar: gzip of 8-bit integers with the axes (input, truth, TiF-V,
TiF-S, iTransformer, PatchTST) x plant x 48 steps of 10 minutes, as differences along time, in 1/250 of the peak power of the
plant in the training part. `demo/solar.json` has the plants and the errors, and `demo/<dataset>.json` 24 variables and three
windows of each other dataset.

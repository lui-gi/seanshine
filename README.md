# seanshine

A set of four practice simulations that run in the browser.

## Quickstart

Requires Python 3 (standard library only, nothing to install).

```bash
python3 run.py
```

This starts a local web server and opens the home page in your default browser. From there, pick one of the four simulations; each one has a **← Home** link in the top-left to get back.

Press `Ctrl+C` in the terminal to stop the server.

Options:

| Flag | Effect |
| --- | --- |
| `--port 9000` | Serve on a different port (default `8000`; `0` picks any free port) |
| `--no-browser` | Start the server without opening the browser |

If the browser doesn't open on its own (e.g. under WSL), open the URL printed in the terminal.

## Project layout

```
run.py            Launcher: serves site/ and opens the home page
site/
  index.html      Home page linking to the four simulations
  css/style.css   Shared styles
  sims/simN.html  Page for simulation N
  js/simN.js      Logic for simulation N
```

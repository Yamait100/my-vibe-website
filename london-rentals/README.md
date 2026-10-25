# London Rentals Finder

A small Python tool that looks for recent London rental listings and shows
them on a web page you can open in your browser.

It searches:

| Source | Status when built (25 Oct 2026) |
|---|---|
| Rightmove | **Working.** Returns real listings with dates and prices. |
| Zoopla | **Blocked.** Zoopla's bot protection (Cloudflare) refused every request with "403". The parser is written but has never been tested on a real page. It may work from your home connection, or it may not. |
| Foxtons | **Reachable, but no dates.** Foxtons doesn't show when a listing was added, so its listings only appear if you answer **y** to question 5. |
| Dexters | **Reachable, but no dates.** Same as Foxtons. Dexters also lists the most expensive homes first, so with a low price limit you may see none. |
| Benham & Reeves | **Reachable, but no dates.** Same as Foxtons. |

## 1. Setup (one time)

1. Install Python 3 from https://www.python.org/downloads/
   (on Windows, tick **"Add Python to PATH"** during installation).
2. Open a terminal in this folder:
   - **Windows:** open the folder in File Explorer, click the address bar, type `cmd` and press Enter.
   - **Mac:** right-click the folder in Finder, then choose **Services → New Terminal at Folder**.
3. Install the two add-ons the tool needs with one line:
   - **Windows:** `py -m pip install -r requirements.txt`
   - **Mac:** `python3 -m pip install -r requirements.txt`

## 2. Running it

- **Windows:** `py rentals.py`
- **Mac:** `python3 rentals.py`

It will ask you five questions. Press Enter to accept the default shown in [brackets]:

1. **Area**: e.g. `Camden`, `Shoreditch`, `SW3`. Leave it blank for all of London.
2. **Minimum monthly rent** in £: leave blank for no minimum.
3. **Maximum monthly rent** in £: leave blank for no maximum. If the minimum is higher than the maximum, it asks again.
4. **Days back**: default 3. This keeps listings added today or in the 3 days before.
5. **Include listings with no date or no price?** Default is no. Answer `y` to see agent listings, which have no dates.

When it finishes, `results.html` opens in your browser. It also saves:

- `results.json`: the listings, in a format other programs can read.
- `rentals_<area>_<date>.csv`: the same listings for Excel (for example `rentals_camden_2026-10-25.csv`).
- `history.json`: remembers listings you've already seen. Anything not seen in an earlier run gets a green **New** label. Delete this file to start fresh. On the very first run, every listing counts as new.

On the web page you can filter by source, bedrooms and price, search by text,
and tick **New only**. It works offline and on a phone.

Weekly rents (like "£600 pw") are converted to monthly: weekly × 52 ÷ 12, so £600 pw = £2,600 pcm.
The price range includes its edges: with a maximum of £2,500, a £2,500 listing is kept.

## 3. Changing the default answers

Open `rentals.py` in any text editor (Notepad, TextEdit) and find the
**SETTINGS** section near the top:

```python
DEFAULT_AREA = ""            # "" means all of London
DEFAULT_MIN_PRICE = None     # pounds per month
DEFAULT_MAX_PRICE = None     # pounds per month
DEFAULT_DAYS_BACK = 3
```

Change `None` to a number, for example `DEFAULT_MIN_PRICE = 1500` and
`DEFAULT_MAX_PRICE = 2800`, then save. Pressing Enter at those questions now uses your numbers.

Other settings in the same section:

- `DELAY_SECONDS`: the pause between requests.
- `MAX_PAGES`: how many result pages to read from Rightmove (about 24 listings each).
  All of London gets hundreds of new listings a day, so 20 pages may only cover the last day or so. Raise it for a wider search, or pick a smaller area.

## 4. Adding a letting agent

1. On the agent's website, search for rentals in any area, e.g. Camden.
2. Copy the address of the results page, e.g.
   `https://www.example-agent.co.uk/to-rent/camden/`
3. Replace the area name with `{area}`:
   `https://www.example-agent.co.uk/to-rent/{area}/`
4. Add that line to `agents.txt` and save.

`{area}` is filled in as lowercase with dashes (`Notting Hill` → `notting-hill`). If you leave the area blank, it is filled in as `london`.

New agents are read by a general-purpose reader that looks for boxes
containing a £ price and a link. It works on some sites and not others. If an
agent shows 0 listings, see the next section. To switch an agent off, put `#`
at the start of its line.

## 5. When a source stops working

Websites change their layout from time to time. When that happens the tool
prints a warning such as `WARNING: Rightmove failed: ...`. It carries on with
the other sources, and the warning also shows at the top of the web page.

What the warnings mean:

- **"blocked the request (HTTP 403)"**: the site detected an automated
  visitor. Code changes usually can't fix this. Try again later or from
  another network, or switch that source off.
- **"returned no listings"** or **"could not find the listing data"**: the
  site's page layout has probably changed, so its reader needs updating.
- **"timed out"**: the site was slow. The tool tries once more by itself.

Each website has its own reader function in `rentals.py`, so you can fix one without touching the others:

| Source | Function to fix |
|---|---|
| Rightmove | `parse_rightmove` (and `rightmove_location` for the area lookup) |
| Zoopla | `parse_zoopla` |
| Foxtons | `parse_foxtons` |
| Dexters | `parse_dexters` |
| Benham & Reeves | `parse_benhams` |
| Any other agent | `parse_generic_agent` |

Each function receives the page's HTML and returns a list of listings. To
switch Zoopla or Rightmove off, put a `#` in front of its `run_source(...)`
line in `main()`.

The easiest way to fix one is to ask an AI assistant: share the function and
a saved copy of the web page (in your browser, **File → Save Page As**), and
ask it to update the function for the new layout. Then run the checks below.

## 6. Checking everything still works

```
py test_rentals.py        (Windows)
python3 test_rentals.py   (Mac)
```

This tests date reading ("Added today", "Added on 22/10/2026"...), price
conversion, the price range edges, the "New" labels and the CSV file. It
doesn't need the internet. It also creates `sample_results.html` with
made-up listings so you can see how the page looks.

## Files in this folder

| File | What it is |
|---|---|
| `rentals.py` | The program |
| `page_template.html` | The design of the results page (edit the `<style>` part to change the look) |
| `agents.txt` | Letting agent pages to search |
| `requirements.txt` | The add-ons to install |
| `test_rentals.py` | Checks for the program |

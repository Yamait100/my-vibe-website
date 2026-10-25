"""
London Rentals Finder
=====================

Finds recent London rental listings on Rightmove, Zoopla and letting agents'
websites, then shows them on a web page (results.html) that opens in your
browser.

How to run:   python rentals.py        (on Mac you may need: python3 rentals.py)

Everything lives in this one folder:
  rentals.py        - this program
  agents.txt        - letting agent web pages to search (one per line)
  results.json      - the listings from the latest run
  rentals_<area>_<date>.csv - the same listings, ready for Excel
  results.html      - the web page with the results
  history.json      - remembers listings seen before (for the "New" label)
"""

import csv
import json
import re
import time
import webbrowser
from datetime import date, datetime, timedelta
from pathlib import Path
from urllib.parse import urljoin, urlsplit, urlunsplit, quote

import requests
from bs4 import BeautifulSoup


# ---------------------------------------------------------------------------
# SETTINGS - change these if you like
# ---------------------------------------------------------------------------

# The answers used when you just press Enter at a question.
# None means "no limit". Example: DEFAULT_MIN_PRICE = 1500
DEFAULT_AREA = ""            # "" means all of London
DEFAULT_MIN_PRICE = None     # pounds per month
DEFAULT_MAX_PRICE = None     # pounds per month
DEFAULT_DAYS_BACK = 3

# How many seconds to wait between web requests (be polite to the websites).
DELAY_SECONDS = 3

# How long to wait for a website to answer before giving up (seconds).
TIMEOUT_SECONDS = 20

# The most result pages to read from Rightmove and Zoopla in one run
# (about 24 listings per page). Raise it for big areas like all of London.
MAX_PAGES = 20

# Make our requests look like they come from a normal web browser.
HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
        "(KHTML, like Gecko) Chrome/129.0 Safari/537.36"
    ),
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "en-GB,en;q=0.9",
}

# All files are kept next to this program.
FOLDER = Path(__file__).resolve().parent
AGENTS_FILE = FOLDER / "agents.txt"
HISTORY_FILE = FOLDER / "history.json"
RESULTS_JSON = FOLDER / "results.json"
RESULTS_HTML = FOLDER / "results.html"

# Rightmove's own code for "London".
RIGHTMOVE_LONDON = "REGION^87490"


# ---------------------------------------------------------------------------
# ASKING THE QUESTIONS
# ---------------------------------------------------------------------------

def ask_number(question, default):
    """Ask for a whole number. Pressing Enter gives the default."""
    while True:
        answer = input(question).strip().replace(",", "").replace("£", "")
        if answer == "":
            return default
        if answer.isdigit():
            return int(answer)
        print("  Please type a whole number (like 2500), or just press Enter.")


def ask_questions():
    """Ask the questions at the start and return the answers."""
    print()
    print("=== London Rentals Finder ===")
    print("Press Enter to accept the default shown in [brackets].")
    print()

    area = input("1. London area to search (e.g. Camden, Shoreditch, SW3) [all of London]: ").strip()
    area = area or DEFAULT_AREA

    while True:
        min_price = ask_number(
            f"2. Minimum monthly rent in £ [{DEFAULT_MIN_PRICE or 'no minimum'}]: ", DEFAULT_MIN_PRICE)
        max_price = ask_number(
            f"3. Maximum monthly rent in £ [{DEFAULT_MAX_PRICE or 'no maximum'}]: ", DEFAULT_MAX_PRICE)
        if min_price is not None and max_price is not None and min_price > max_price:
            print("  The minimum is higher than the maximum. Please try again.")
            continue
        break

    while True:
        days = ask_number(f"4. How many days back to look [{DEFAULT_DAYS_BACK}]: ", DEFAULT_DAYS_BACK)
        if days >= 0:
            break

    answer = input("5. Include listings with no date or no price? (y/N) [N]: ").strip().lower()
    include_incomplete = answer in ("y", "yes")

    return {
        "area": area,
        "min_price": min_price,
        "max_price": max_price,
        "days": days,
        "include_incomplete": include_incomplete,
    }


# ---------------------------------------------------------------------------
# DOWNLOADING WEB PAGES
# ---------------------------------------------------------------------------

session = requests.Session()
session.headers.update(HEADERS)
_last_request_time = 0.0


def fetch(url, params=None, headers=None):
    """
    Download a web page and return its text.
    Waits a few seconds between requests, and tries once more on a timeout.
    Raises an error if the site refuses or fails, so the caller can warn.
    """
    global _last_request_time
    for attempt in (1, 2):
        # Wait so we don't hit websites too quickly.
        wait = DELAY_SECONDS - (time.time() - _last_request_time)
        if wait > 0:
            time.sleep(wait)
        _last_request_time = time.time()
        try:
            response = session.get(url, params=params, headers=headers, timeout=TIMEOUT_SECONDS)
        except requests.Timeout:
            if attempt == 1:
                print("    (timed out, trying once more...)")
                continue
            raise
        if response.status_code == 403:
            raise RuntimeError("the site blocked the request (HTTP 403 - it probably detected a robot)")
        response.raise_for_status()
        return response.text


# ---------------------------------------------------------------------------
# UNDERSTANDING PRICES AND DATES
# ---------------------------------------------------------------------------

def parse_price_to_monthly(text):
    """
    Turn price text into a monthly price in pounds (a whole number).
      "£2,500 pcm"  -> 2500
      "£600 pw"     -> 2600   (weekly x 52 weeks / 12 months)
      "£1,800"      -> 1800   (no period given: treated as monthly)
    If the text shows both a weekly and a monthly price, the monthly one wins.
    Returns None if no price can be found.
    """
    if not text:
        return None
    text = str(text).lower().replace("\xa0", " ")

    # Find every "£1,234" in the text, along with the words just after it.
    matches = re.findall(r"£\s*([\d,]+(?:\.\d+)?)\s*([a-z/. ]{0,22})", text)
    if not matches:
        return None

    monthly_words = ("pcm", "p.c.m", "per month", "per calendar month", "/month", "pm", "a month", "monthly")
    weekly_words = ("pw", "p.w", "p/w", "per week", "/week", "a week", "weekly", "pppw")
    yearly_words = ("pa", "p.a", "per annum", "per year", "/year", "a year", "annually")

    found = []
    for number, after in matches:
        amount = float(number.replace(",", ""))
        after = after.strip()
        if after.startswith(monthly_words):
            found.append(("month", amount))
        elif after.startswith(weekly_words):
            found.append(("week", amount))
        elif after.startswith(yearly_words):
            found.append(("year", amount))
        else:
            found.append(("unknown", amount))

    # Prefer a monthly price, then weekly, then yearly, then anything.
    for period in ("month", "week", "year", "unknown"):
        for p, amount in found:
            if p == period:
                if period == "week":
                    amount = amount * 52 / 12
                elif period == "year":
                    amount = amount / 12
                return int(round(amount))
    return None


MONTHS = {m: i for i, m in enumerate(
    ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"], start=1)}


def parse_listing_date(text, today=None):
    """
    Turn date text into a real date. Returns None if no date is found.
      "Added today"            -> today
      "Added yesterday"        -> yesterday
      "Added on 22/10/2026"    -> 22 October 2026
      "Listed on 22nd Oct 2026"-> 22 October 2026
      "2026-10-20T23:31:37Z"   -> 20 October 2026
      "Added 3 days ago"       -> 3 days before today
    """
    if not text:
        return None
    today = today or date.today()
    text = str(text).lower().strip()

    if "today" in text or "just added" in text or "hours ago" in text or "minutes ago" in text:
        return today
    if "yesterday" in text:
        return today - timedelta(days=1)

    m = re.search(r"(\d+)\s+days?\s+ago", text)
    if m:
        return today - timedelta(days=int(m.group(1)))

    # 2026-10-20 (also the start of 2026-10-20T23:31:37Z)
    m = re.search(r"(\d{4})-(\d{1,2})-(\d{1,2})", text)
    if m:
        return _safe_date(int(m.group(1)), int(m.group(2)), int(m.group(3)))

    # 22/10/2026 or 22-10-2026 or 22.10.26 (UK style: day first)
    m = re.search(r"(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})", text)
    if m:
        year = int(m.group(3))
        if year < 100:
            year += 2000
        return _safe_date(year, int(m.group(2)), int(m.group(1)))

    # 22nd Oct 2026 / 22 October 2026
    m = re.search(r"(\d{1,2})(?:st|nd|rd|th)?\s+([a-z]{3})[a-z]*\.?,?\s+(\d{4})", text)
    if m and m.group(2) in MONTHS:
        return _safe_date(int(m.group(3)), MONTHS[m.group(2)], int(m.group(1)))

    return None


def _safe_date(year, month, day):
    """Make a date, or return None if the numbers are not a real date."""
    try:
        return date(year, month, day)
    except ValueError:
        return None


def parse_bedrooms(text):
    """Find the number of bedrooms in text like '2 bed flat'. Studio = 0."""
    if not text:
        return None
    text = str(text).lower()
    if "studio" in text:
        return 0
    m = re.search(r"(\d+)\s*(?:bed|bedroom|bedrooms|beds)\b", text)
    return int(m.group(1)) if m else None


PROPERTY_TYPES = ["studio", "penthouse", "maisonette", "apartment", "flat", "duplex", "bungalow",
                  "cottage", "semi-detached house", "detached house", "terraced house",
                  "end of terrace house", "town house", "house", "room"]


def guess_property_type(text):
    """Find a property type word (flat, house, studio...) in some text."""
    text = (text or "").lower().replace("-", " ")
    for word in PROPERTY_TYPES:
        # \b means "whole word only", so "bathroom" does not count as "room".
        if re.search(r"\b" + word.replace("-", " ") + r"s?\b", text):
            return word.title()
    return ""


def make_listing(source, url, price_text="", price_pcm=None, listed=None,
                 address="", bedrooms=None, property_type=""):
    """Put one listing's details into a standard shape."""
    if price_pcm is None:
        price_pcm = parse_price_to_monthly(price_text)
    return {
        "source": source,
        "date_listed": listed.isoformat() if listed else "",
        "price_pcm": price_pcm,
        "address": " ".join((address or "").split()),
        "bedrooms": bedrooms,
        "property_type": property_type or "",
        "url": url,
    }


# ---------------------------------------------------------------------------
# RIGHTMOVE
# ---------------------------------------------------------------------------

def rightmove_location(area):
    """Ask Rightmove's search box which location code matches the area."""
    if not area:
        return RIGHTMOVE_LONDON
    data = json.loads(fetch("https://los.rightmove.co.uk/typeahead",
                            params={"query": area, "limit": 10, "exclude": "STREET"},
                            headers={"Accept": "application/json"}))
    matches = [m for m in data.get("matches", []) if m.get("type") in ("REGION", "OUTCODE")]
    if not matches:
        raise RuntimeError(f"Rightmove does not recognise the area '{area}'")
    # Prefer a match that mentions London.
    london = [m for m in matches if "london" in m.get("displayName", "").lower()
              or m.get("type") == "OUTCODE"]
    best = (london or matches)[0]
    print(f"    Rightmove area: {best['displayName']}")
    return f"{best['type']}^{best['id']}"


def search_rightmove(settings):
    """Search Rightmove (newest first) and return a list of listings."""
    params = {
        "locationIdentifier": rightmove_location(settings["area"]),
        "sortType": 6,                       # 6 = newest listed first
        "channel": "RENT",
    }
    if settings["min_price"] is not None:
        params["minPrice"] = settings["min_price"]
    if settings["max_price"] is not None:
        params["maxPrice"] = settings["max_price"]
    # Rightmove only allows 1, 3, 7 or 14 days. Pick the smallest that covers our window.
    for allowed in (1, 3, 7, 14):
        if settings["days"] <= allowed:
            params["maxDaysSinceAdded"] = allowed
            break

    listings = []
    for page in range(MAX_PAGES):
        params["index"] = page * 24
        html = fetch("https://www.rightmove.co.uk/property-to-rent/find.html", params=params)
        found, total = parse_rightmove(html)
        listings.extend(found)
        if not found or (page + 1) * 24 >= total:
            break
    return listings


def parse_rightmove(html):
    """
    Read one Rightmove results page.
    The listings are stored as data inside a <script id="__NEXT_DATA__"> tag.
    Returns (listings, total number of results).
    """
    soup = BeautifulSoup(html, "html.parser")
    tag = soup.find("script", id="__NEXT_DATA__")
    if not tag:
        raise RuntimeError("could not find the listing data on the Rightmove page (the site layout may have changed)")
    results = json.loads(tag.string)["props"]["pageProps"]["searchResults"]
    total = int(str(results.get("resultCount", "0")).replace(",", "") or 0)

    listings = []
    for p in results.get("properties", []):
        price = p.get("price", {})
        amount = price.get("amount")
        frequency = price.get("frequency", "monthly")
        if amount is not None:
            if frequency == "weekly":
                amount = amount * 52 / 12
            elif frequency == "yearly":
                amount = amount / 12
            amount = int(round(amount))
        # firstVisibleDate is when the listing first appeared. If missing, use
        # the "Added on ..." text (but not "Reduced on ...", which is a price cut).
        listed = parse_listing_date(p.get("firstVisibleDate"))
        added_text = p.get("addedOrReduced") or ""
        if not listed and added_text.lower().startswith("added"):
            listed = parse_listing_date(added_text)
        bedrooms = p.get("bedrooms")
        if bedrooms is None and "studio" in (p.get("propertySubType") or "").lower():
            bedrooms = 0
        listings.append(make_listing(
            source="Rightmove",
            url=urljoin("https://www.rightmove.co.uk", p.get("propertyUrl", "")),
            price_pcm=amount,
            listed=listed,
            address=p.get("displayAddress", ""),
            bedrooms=bedrooms,
            property_type=p.get("propertySubType") or "",
        ))
    return listings, total


# ---------------------------------------------------------------------------
# ZOOPLA
# ---------------------------------------------------------------------------

def search_zoopla(settings):
    """Search Zoopla (newest first) and return a list of listings."""
    slug = area_slug(settings["area"]) if settings["area"] else "london"
    url = f"https://www.zoopla.co.uk/to-rent/property/{slug}/"
    params = {
        "results_sort": "newest_listings",
        "search_source": "to-rent",
        "price_frequency": "per_month",
    }
    if settings["min_price"] is not None:
        params["price_min"] = settings["min_price"]
    if settings["max_price"] is not None:
        params["price_max"] = settings["max_price"]

    listings = []
    for page in range(1, MAX_PAGES + 1):
        params["pn"] = page
        found = parse_zoopla(fetch(url, params=params))
        new = [x for x in found if x["url"] not in {y["url"] for y in listings}]
        if not new:
            break
        listings.extend(new)
        # Results are newest first, so stop once a whole page is too old.
        if all(x["date_listed"] and x["date_listed"] < settings["cutoff"] for x in new):
            break
    return listings


def parse_zoopla(html):
    """
    Read one Zoopla results page.
    Each listing links to /to-rent/details/<number>/. We take the box around
    each link and read the price, beds, address and "Listed on" date from it.
    """
    soup = BeautifulSoup(html, "html.parser")
    listings = []
    for url, card in find_cards(soup, r"/to-rent/details/\d+", "https://www.zoopla.co.uk"):
        text = card.get_text(" ", strip=True)
        address_tag = card.find("address")
        address = address_tag.get_text(" ", strip=True) if address_tag else ""
        m = re.search(r"((?:listed|added) (?:on )?[^£|]{0,25}?\d{4}|(?:listed|added) (?:today|yesterday))", text, re.I)
        listings.append(make_listing(
            source="Zoopla",
            url=url.split("?")[0],
            price_text=text,
            listed=parse_listing_date(m.group(1)) if m else None,
            address=address,
            bedrooms=parse_bedrooms(text),
            property_type=guess_property_type(text),
        ))
    return listings


# ---------------------------------------------------------------------------
# LETTING AGENTS (from agents.txt)
# ---------------------------------------------------------------------------

def parse_foxtons(html, page_url):
    """
    Foxtons: listings are stored as data in <script id="__NEXT_DATA__">.
    Foxtons does not show the date a listing was added.
    """
    soup = BeautifulSoup(html, "html.parser")
    tag = soup.find("script", id="__NEXT_DATA__")
    if not tag:
        raise RuntimeError("could not find the listing data on the Foxtons page")
    data = json.loads(tag.string)["props"]["pageProps"]["pageData"]["data"]
    listings = []
    for p in data.get("data", []):
        ref = p.get("propertyReference", "")
        postcode = (p.get("postcodeShort") or "").lower()
        street = p.get("streetName", "")
        place = p.get("locationName", "")
        address = street if place in street else f"{street}, {place}"
        type_group = (p.get("typeGroup") or "").rstrip("s").title()   # "flats" -> "Flat"
        listings.append(make_listing(
            source="Foxtons",
            url=f"https://www.foxtons.co.uk/properties-to-rent/{postcode}/{ref}",
            price_pcm=p.get("pricePcm"),
            listed=parse_listing_date(p.get("firstPublished")),
            address=address,
            bedrooms=p.get("bedrooms"),
            property_type=type_group,
        ))
    return listings


def parse_dexters(html, page_url):
    """
    Dexters: each listing is an <li class="result ..."> box.
    Dexters does not show the date a listing was added.
    """
    soup = BeautifulSoup(html, "html.parser")
    listings = []
    for box in soup.select("li.result"):
        link = box.select_one("h2 a")
        if not link:
            continue
        price = box.select_one(".price")
        beds = box.select_one(".Bedrooms")
        listings.append(make_listing(
            source="Dexters",
            url=urljoin(page_url, link["href"]),
            price_text=price.get_text(" ", strip=True) if price else "",
            address=link.get_text(", ", strip=True),
            bedrooms=parse_bedrooms(beds.get_text() if beds else box.get_text(" ")),
            # The link looks like /property-for-rent/flat-to-rent-in-...
            property_type=guess_property_type(link["href"].split("-to-rent")[0]),
        ))
    return listings


def parse_benhams(html, page_url):
    """
    Benham & Reeves: each listing has an <h2 class="card-title"> with a link.
    Benham & Reeves does not show the date a listing was added.
    """
    soup = BeautifulSoup(html, "html.parser")
    listings = []
    for title in soup.select("h2.card-title"):
        link = title.find("a", href=True)
        box = title.find_parent(class_="card-body") or title.parent
        if not link:
            continue
        text = box.get_text(" ", strip=True)
        listings.append(make_listing(
            source="Benham & Reeves",
            url=urljoin(page_url, link["href"]),
            price_text=text,
            address=link.get_text(" ", strip=True),
            bedrooms=parse_bedrooms(text),
            property_type=guess_property_type(text),
        ))
    return listings


def parse_generic_agent(html, page_url):
    """
    For agents without their own parser: look for links that sit in a box
    with a £ price, and read what we can from the box's text.
    """
    soup = BeautifulSoup(html, "html.parser")
    site = urlsplit(page_url)
    name = site.netloc.replace("www.", "")
    listings = []
    for url, card in find_cards(soup, r"/(propert|rent|let|detail)", f"{site.scheme}://{site.netloc}"):
        text = card.get_text(" ", strip=True)
        m = re.search(r"((?:added|listed) (?:on )?[^£|]{0,25}?\d{4}|(?:added|listed) (?:today|yesterday))", text, re.I)
        heading = card.find(["h2", "h3", "address"])
        listings.append(make_listing(
            source=name,
            url=url,
            price_text=text,
            listed=parse_listing_date(m.group(1)) if m else None,
            address=heading.get_text(" ", strip=True) if heading else "",
            bedrooms=parse_bedrooms(text),
            property_type=guess_property_type(text),
        ))
    return listings


# Which parser to use for which website. Add a line here when you write a
# parser for a new agent. Any other website uses parse_generic_agent.
AGENT_PARSERS = {
    "foxtons.co.uk": parse_foxtons,
    "dexters.co.uk": parse_dexters,
    "benhams.com": parse_benhams,
}


def read_agents_file():
    """Read agents.txt: one web address per line. Lines starting with # are ignored."""
    if not AGENTS_FILE.exists():
        print(f"  WARNING: {AGENTS_FILE.name} not found, skipping letting agents.")
        return []
    lines = AGENTS_FILE.read_text(encoding="utf-8").splitlines()
    return [line.strip() for line in lines if line.strip() and not line.strip().startswith("#")]


def search_agent(url_template, settings):
    """Fetch one agent's 'to rent' page and read its listings."""
    slug = area_slug(settings["area"]) if settings["area"] else "london"
    url = url_template.replace("{area}", quote(slug))
    domain = urlsplit(url).netloc.replace("www.", "")
    parser = AGENT_PARSERS.get(domain, parse_generic_agent)
    return parser(fetch(url), url)


def find_cards(soup, link_pattern, base_url):
    """
    Find listing "boxes" on a page: for each link matching link_pattern, walk
    up the page until we reach a box that contains a £ price. Returns a list
    of (full link, box) pairs, one per listing.
    """
    seen = set()
    cards = []
    for link in soup.find_all("a", href=True):
        if not re.search(link_pattern, link["href"], re.I):
            continue
        url = urljoin(base_url, link["href"]).split("#")[0]
        if url in seen:
            continue
        box = link
        for _ in range(8):
            box = box.parent
            if box is None:
                break
            if "£" in box.get_text():
                break
        if box is None or "£" not in box.get_text() or len(box.get_text()) > 3000:
            continue
        seen.add(url)
        cards.append((url, box))
    return cards


def area_slug(area):
    """Turn an area name into the form used in web addresses: 'Notting Hill' -> 'notting-hill'."""
    return re.sub(r"[^a-z0-9]+", "-", area.lower()).strip("-")


# ---------------------------------------------------------------------------
# FILTERING, HISTORY AND SAVING
# ---------------------------------------------------------------------------

def clean_url(url):
    """Make URLs comparable: remove the #part and any trailing slash."""
    parts = urlsplit(url)
    return urlunsplit((parts.scheme, parts.netloc.lower(), parts.path.rstrip("/"), parts.query, ""))


def filter_listings(listings, settings):
    """
    Remove duplicates, and drop anything outside the time window or price range.
    Listings with no date or price are dropped unless the user asked to keep them.
    The price range includes its boundaries (min <= price <= max).
    """
    kept = []
    seen = set()
    for item in listings:
        item["url"] = clean_url(item["url"])
        if item["url"] in seen:
            continue
        seen.add(item["url"])

        if item["date_listed"]:
            if item["date_listed"] < settings["cutoff"]:
                continue
        elif not settings["include_incomplete"]:
            continue

        price = item["price_pcm"]
        if price is None:
            if not settings["include_incomplete"]:
                continue
        else:
            if settings["min_price"] is not None and price < settings["min_price"]:
                continue
            if settings["max_price"] is not None and price > settings["max_price"]:
                continue
        kept.append(item)

    # Newest first; listings with no date go to the bottom.
    kept.sort(key=lambda x: x["date_listed"] or "0000", reverse=True)
    return kept


def mark_new(listings, now_text):
    """
    Label listings we have not seen in an earlier run as new, using history.json.
    On the very first run every listing counts as new.
    """
    history = {}
    if HISTORY_FILE.exists():
        try:
            history = json.loads(HISTORY_FILE.read_text(encoding="utf-8"))
        except (ValueError, OSError):
            print("  WARNING: history.json could not be read, starting a fresh history.")
    for item in listings:
        item["is_new"] = item["url"] not in history
        history.setdefault(item["url"], now_text)
    HISTORY_FILE.write_text(json.dumps(history, indent=1), encoding="utf-8")
    return listings


CSV_COLUMNS = ["is_new", "date_listed", "source", "price_pcm", "address", "bedrooms", "property_type", "url"]


def save_csv(listings, path):
    """Save as CSV. 'utf-8-sig' makes Excel show the £ sign correctly."""
    with open(path, "w", newline="", encoding="utf-8-sig") as f:
        writer = csv.DictWriter(f, fieldnames=CSV_COLUMNS, extrasaction="ignore")
        writer.writeheader()
        for item in listings:
            row = dict(item)
            row["is_new"] = "New" if item.get("is_new") else ""
            writer.writerow(row)


def describe_price_range(min_price, max_price):
    """Words for the price range, e.g. '£1,000 – £2,500 pcm'."""
    if min_price is None and max_price is None:
        return "any price"
    if max_price is None:
        return f"from £{min_price:,} pcm"
    if min_price is None:
        return f"up to £{max_price:,} pcm"
    return f"£{min_price:,} – £{max_price:,} pcm"


def build_html(listings, summary):
    """
    Create the results web page as one self-contained file.
    The listings are stored inside the page; a small script draws the table
    and runs the filters. Nothing is loaded from the internet.
    """
    template = (FOLDER / "page_template.html").read_text(encoding="utf-8")
    payload = json.dumps({"summary": summary, "listings": listings}, ensure_ascii=False)
    # Make sure the data can't accidentally close the <script> tag.
    payload = payload.replace("<", "\\u003c")
    return template.replace("/*DATA*/null", payload)


# ---------------------------------------------------------------------------
# THE MAIN PROGRAM
# ---------------------------------------------------------------------------

def run_source(name, function, results, problems):
    """Run one source. If it fails, print a warning and carry on."""
    print(f"\nSearching {name}...")
    try:
        found = function()
    except Exception as error:          # any problem at all: warn and continue
        print(f"  WARNING: {name} failed: {error}")
        problems.append(f"{name}: {error}")
        return
    if not found:
        print(f"  WARNING: {name} returned no listings.")
        problems.append(f"{name}: no listings found")
        return
    print(f"  Found {len(found)} listings on {name}.")
    results.extend(found)


def main():
    settings = ask_questions()
    now = datetime.now()
    settings["cutoff"] = (date.today() - timedelta(days=settings["days"])).isoformat()

    results = []
    problems = []
    run_source("Rightmove", lambda: search_rightmove(settings), results, problems)
    run_source("Zoopla", lambda: search_zoopla(settings), results, problems)
    for template in read_agents_file():
        name = urlsplit(template).netloc.replace("www.", "")
        run_source(name, lambda t=template: search_agent(t, settings), results, problems)

    listings = filter_listings(results, settings)
    mark_new(listings, now.isoformat(timespec="seconds"))

    area_name = settings["area"] or "All of London"
    summary = {
        "area": area_name,
        "price_range": describe_price_range(settings["min_price"], settings["max_price"]),
        "days": settings["days"],
        "since": settings["cutoff"],
        "run_time": now.strftime("%d %b %Y, %H:%M"),
        "count": len(listings),
        "include_incomplete": settings["include_incomplete"],
        "problems": problems,
    }

    RESULTS_JSON.write_text(json.dumps({"summary": summary, "listings": listings}, indent=1,
                                       ensure_ascii=False), encoding="utf-8")
    csv_path = FOLDER / f"rentals_{area_slug(area_name)}_{now:%Y-%m-%d}.csv"
    save_csv(listings, csv_path)
    RESULTS_HTML.write_text(build_html(listings, summary), encoding="utf-8")

    print("\n=== Done ===")
    print(f"{len(listings)} listings kept ({sum(x['is_new'] for x in listings)} new since last run).")
    print(f"Saved: {RESULTS_JSON.name}, {csv_path.name}, {RESULTS_HTML.name}")
    if problems:
        print("Sources with problems:")
        for p in problems:
            print("  -", p)
    webbrowser.open(RESULTS_HTML.as_uri())


if __name__ == "__main__":
    main()

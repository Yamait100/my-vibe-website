"""
Quick checks for rentals.py. No internet needed.

Run with:   python test_rentals.py
It prints OK for each check, and creates sample_results.html so you can see
what the page looks like with made-up listings.
"""

import json
import tempfile
from datetime import date
from pathlib import Path

import rentals

TODAY = date(2026, 10, 25)


def check(name, actual, expected):
    if actual != expected:
        raise AssertionError(f"{name}: expected {expected!r}, got {actual!r}")
    print(f"OK  {name}: {actual!r}")


def test_dates():
    check("Added today", rentals.parse_listing_date("Added today", TODAY), date(2026, 10, 25))
    check("Added yesterday", rentals.parse_listing_date("Added yesterday", TODAY), date(2026, 10, 24))
    check("Added on 22/10/2026", rentals.parse_listing_date("Added on 22/10/2026", TODAY), date(2026, 10, 22))
    check("Listed on 22nd Oct 2026", rentals.parse_listing_date("Listed on 22nd Oct 2026", TODAY), date(2026, 10, 22))
    check("ISO date", rentals.parse_listing_date("2026-10-20T23:31:37Z", TODAY), date(2026, 10, 20))
    check("3 days ago", rentals.parse_listing_date("Added 3 days ago", TODAY), date(2026, 10, 22))
    check("no date", rentals.parse_listing_date("Reduced price", TODAY), None)
    check("impossible date", rentals.parse_listing_date("Added on 31/02/2026", TODAY), None)


def test_prices():
    check("£2,500 pcm", rentals.parse_price_to_monthly("£2,500 pcm"), 2500)
    check("£600 pw", rentals.parse_price_to_monthly("£600 pw"), 2600)
    check("£1,800", rentals.parse_price_to_monthly("£1,800"), 1800)
    check("£623 per week (£2,700 per month)",
          rentals.parse_price_to_monthly("£623 per week (£2,700 per month)"), 2700)
    check("£2,769 Pw / £12,000 Pcm", rentals.parse_price_to_monthly("£2,769 Pw / £12,000 Pcm"), 12000)
    check("£30,000 per annum", rentals.parse_price_to_monthly("£30,000 per annum"), 2500)
    check("POA", rentals.parse_price_to_monthly("Price on application"), None)


def test_property_types():
    check("bathrooms is not a room", rentals.guess_property_type("2 Bedrooms 2 Bathrooms"), "")
    check("2 bed flat", rentals.guess_property_type("2 bed flat to rent"), "Flat")
    check("studio", rentals.parse_bedrooms("Studio apartment"), 0)
    check("3 bedrooms", rentals.parse_bedrooms("3 Bedrooms 2 Bathrooms"), 3)


def sample(url, price_text, listed, source="Rightmove", beds=2, kind="Flat", address="1 Test Street, NW1"):
    return rentals.make_listing(source, url, price_text=price_text, listed=listed,
                                address=address, bedrooms=beds, property_type=kind)


def settings(min_price, max_price, include=False):
    return {"min_price": min_price, "max_price": max_price, "include_incomplete": include,
            "cutoff": "2026-10-22", "days": 3}


def test_price_filter():
    items = [
        sample("https://a.test/1", "£2,500 pcm", TODAY),   # 2500 - on the max boundary
        sample("https://a.test/2", "£600 pw", TODAY),      # 2600 - just above max
        sample("https://a.test/3", "£1,800", TODAY),       # 1800 - on the min boundary
        sample("https://a.test/4", "£1,799 pcm", TODAY),   # just below min
        sample("https://a.test/5", "£2,501 pcm", TODAY),   # just above max
    ]
    kept = rentals.filter_listings([dict(x) for x in items], settings(1800, 2500))
    check("price range 1800-2500 keeps boundaries", sorted(x["price_pcm"] for x in kept), [1800, 2500])

    kept = rentals.filter_listings([dict(x) for x in items], settings(2600, 2600))
    check("price range 2600-2600 keeps £600 pw", [x["price_pcm"] for x in kept], [2600])

    kept = rentals.filter_listings([dict(x) for x in items], settings(None, None))
    check("no price range keeps all", len(kept), 5)


def test_date_window_and_missing():
    items = [
        sample("https://b.test/1", "£2,000 pcm", date(2026, 10, 22)),   # on the cutoff day: kept
        sample("https://b.test/2", "£2,000 pcm", date(2026, 10, 21)),   # one day too old
        sample("https://b.test/3", "£2,000 pcm", None),                 # no date
        sample("https://b.test/4", "Price on application", TODAY),      # no price
        sample("https://b.test/1#photos", "£2,000 pcm", date(2026, 10, 22)),  # duplicate URL
    ]
    kept = rentals.filter_listings([dict(x) for x in items], settings(None, None))
    check("window + skip incomplete", [x["url"] for x in kept], ["https://b.test/1"])
    kept = rentals.filter_listings([dict(x) for x in items], settings(None, None, include=True))
    check("include incomplete", sorted(x["url"] for x in kept),
          ["https://b.test/1", "https://b.test/3", "https://b.test/4"])
    check("undated listings sorted last", kept[-1]["date_listed"], "")


def test_history_and_html():
    with tempfile.TemporaryDirectory() as tmp:
        rentals.HISTORY_FILE = Path(tmp) / "history.json"
        first = [sample("https://c.test/1", "£2,000 pcm", TODAY)]
        rentals.mark_new(first, "2026-10-24T10:00:00")
        check("first run: listing is new", first[0]["is_new"], True)

        second = [sample("https://c.test/1", "£2,000 pcm", TODAY), sample("https://c.test/2", "£2,100 pcm", TODAY)]
        rentals.mark_new(second, "2026-10-25T10:00:00")
        check("second run: old listing not new", second[0]["is_new"], False)
        check("second run: new listing is new", second[1]["is_new"], True)

        csv_path = Path(tmp) / "test.csv"
        rentals.save_csv(second, csv_path)
        check("CSV starts with Excel marker", csv_path.read_bytes()[:3], b"\xef\xbb\xbf")

    listings = [
        sample("https://www.rightmove.co.uk/properties/1", "£2,500 pcm", date(2026, 10, 25), "Rightmove", 2, "Flat", "Camden Road, NW1"),
        sample("https://www.zoopla.co.uk/to-rent/details/2", "£600 pw", date(2026, 10, 24), "Zoopla", 1, "Apartment", "Kentish Town Road, NW5"),
        sample("https://www.foxtons.co.uk/properties-to-rent/nw1/x", "£1,800", date(2026, 10, 23), "Foxtons", 0, "Studio", "Arlington Road, NW1"),
        sample("https://www.dexters.co.uk/property-for-rent/y", "£4,200 pcm", date(2026, 10, 22), "Dexters", 4, "House", "Evil </script><b>Street</b>"),
    ]
    for i, x in enumerate(listings):
        x["is_new"] = i % 2 == 0
    summary = {"area": "Camden", "price_range": "£1,000 – £5,000 pcm", "days": 3, "since": "2026-10-22",
               "run_time": "25 Oct 2026, 10:00", "count": len(listings),
               "include_incomplete": False, "problems": ["Zoopla: blocked (sample warning)"]}
    html = rentals.build_html(listings, summary)
    out = Path(rentals.FOLDER) / "sample_results.html"
    out.write_text(html, encoding="utf-8")
    check("HTML has no external links to scripts or styles", ("src=\"http" in html) or ("<link" in html), False)
    check("HTML data cannot break out of <script>", "</script><b>" in html, False)
    data_start = html.index("var DATA = ") + len("var DATA = ")
    data = json.loads(html[data_start:html.index(";\n", data_start)])
    check("HTML contains all sample listings", len(data["listings"]), 4)
    print(f"    Sample page written to {out.name} - double-click it to have a look.")


if __name__ == "__main__":
    test_dates()
    test_prices()
    test_property_types()
    test_price_filter()
    test_date_window_and_missing()
    test_history_and_html()
    print("\nAll checks passed.")

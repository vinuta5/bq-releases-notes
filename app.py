import os
import re
import urllib.request
import urllib.error
from xml.etree import ElementTree as ET
from datetime import datetime
from flask import Flask, jsonify, render_template, request

app = Flask(__name__)

# Simple in-memory cache
cache = {
    "data": None,
    "last_fetched": None
}

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
CACHE_DURATION_SECONDS = 300  # 5 minutes

def parse_xml_feed(xml_data):
    """
    Parses the BigQuery Release Notes Atom XML feed and splits combined daily entries
    into individual update objects.
    """
    root = ET.fromstring(xml_data)
    
    # Atom namespace
    ns = {"atom": "http://www.w3.org/2005/Atom"}
    
    feed_title = root.find("atom:title", ns)
    feed_title_text = feed_title.text if feed_title is not None else "BigQuery - Release notes"
    
    entries = []
    for entry in root.findall("atom:entry", ns):
        # Extract basic entry elements
        title_el = entry.find("atom:title", ns)
        id_el = entry.find("atom:id", ns)
        updated_el = entry.find("atom:updated", ns)
        link_el = entry.find("atom:link[@rel='alternate']", ns)
        if link_el is None:
            # Fallback to any link
            link_el = entry.find("atom:link", ns)
            
        content_el = entry.find("atom:content", ns)
        
        date_str = title_el.text if title_el is not None else "Unknown Date"
        entry_id = id_el.text if id_el is not None else ""
        updated_time = updated_el.text if updated_el is not None else ""
        alternate_url = link_el.attrib.get("href", "") if link_el is not None else ""
        content_html = content_el.text if content_el is not None else ""
        
        # Parse the HTML content of the entry to split into individual updates
        # The content usually contains: <h3>UpdateType</h3> <p>description...</p>
        matches = list(re.finditer(r'<h3[^>]*>(.*?)</h3>', content_html, re.DOTALL | re.IGNORECASE))
        
        if not matches:
            # Fallback if no <h3> tags are found
            entries.append({
                "id": entry_id,
                "date": date_str,
                "updated_at": updated_time,
                "url": alternate_url,
                "type": "Update",
                "body": content_html.strip(),
                "share_url": alternate_url
            })
            continue
            
        for i, match in enumerate(matches):
            update_type = match.group(1).strip()
            
            # Extract content between this h3 and the next h3 (or end of string)
            start_pos = match.end()
            end_pos = matches[i+1].start() if i + 1 < len(matches) else len(content_html)
            update_body = content_html[start_pos:end_pos].strip()
            
            # Generate a specific share URL pointing to the day's release note anchor
            # Usually, the alternate URL already has the anchor, e.g., ...#June_17_2026
            share_url = alternate_url
            
            # Create a unique ID for this sub-update
            sub_id = f"{entry_id}_update_{i}"
            
            entries.append({
                "id": sub_id,
                "date": date_str,
                "updated_at": updated_time,
                "url": alternate_url,
                "type": update_type,
                "body": update_body,
                "share_url": share_url
            })
            
    return {
        "title": feed_title_text,
        "entries": entries
    }

def fetch_feed(force_refresh=False):
    """
    Fetches the Atom feed from the remote URL. Employs caching.
    """
    global cache
    now = datetime.now()
    
    # Check cache eligibility
    if not force_refresh and cache["data"] is not None and cache["last_fetched"] is not None:
        elapsed = (now - cache["last_fetched"]).total_seconds()
        if elapsed < CACHE_DURATION_SECONDS:
            return cache["data"], cache["last_fetched"], "cache_hit"
            
    try:
        # Fetch xml
        req = urllib.request.Request(
            FEED_URL, 
            headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) BigQueryReleaseNotesTracker/1.0'}
        )
        with urllib.request.urlopen(req, timeout=10) as response:
            xml_data = response.read()
            
        parsed_feed = parse_xml_feed(xml_data.decode("utf-8"))
        
        # Save to cache
        cache["data"] = parsed_feed
        cache["last_fetched"] = now
        return parsed_feed, now, "fetch_success"
        
    except urllib.error.URLError as e:
        print(f"Network error fetching feed: {e}")
        # If network error, return cached data as fallback if available
        if cache["data"] is not None:
            return cache["data"], cache["last_fetched"], "cache_fallback"
        raise e
    except Exception as e:
        print(f"General error parsing feed: {e}")
        if cache["data"] is not None:
            return cache["data"], cache["last_fetched"], "cache_fallback"
        raise e

@app.route("/")
def index():
    return render_template("index.html")

@app.route("/api/feed")
def get_feed():
    force_refresh = request.args.get("refresh", "false").lower() == "true"
    try:
        data, last_fetched, status = fetch_feed(force_refresh=force_refresh)
        return jsonify({
            "success": True,
            "status": status,
            "last_fetched": last_fetched.isoformat(),
            "feed": data
        })
    except Exception as e:
        return jsonify({
            "success": False,
            "error": str(e)
        }), 500

if __name__ == "__main__":
    app.run(debug=True, host="0.0.0.0", port=5001)


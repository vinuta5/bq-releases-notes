# BigQuery Release Notes Hub & Social Composer

A beautiful, premium web application built using Python Flask, plain vanilla HTML, JavaScript, and CSS that fetches Google's official BigQuery release notes and enables you to curate and tweet about specific updates on X (Twitter).

## Features

- **Automated Parser**: Fetches the official Atom feed, parsing and splitting daily combined entries into individual, category-specific updates (e.g., Features, Announcements, Issues, Changes, Deprecations).
- **Interactive Search & Filtering**: Instantly search by keyword and filter by update category with real-time UI updates.
- **X Social Composer**: Select any specific release note to automatically generate a tweet draft with character limit checking (280 characters), word-boundary smart truncation, and direct X Web Intent integration.
- **Rich Aesthetics**: Premium dark mode UI using glassmorphism, gradient accents, Google Fonts (Outfit & Inter), smooth micro-animations (pulse state, loading spinner, progress ring for character count).
- **Resilient Caching**: Implements in-memory caching to optimize feed fetching, with a force-refresh manual override.
- **Native Modal Error Handling**: Beautiful native `<dialog>` modal showing errors gracefully when offline or network fails.

## Installation & Setup

1. **Prerequisites**: Python 3.9+ installed.
2. **Setup Virtual Environment & Dependencies**:
   If not already configured, run the following in the project root:
   ```bash
   python3 -m venv .venv
   source .venv/bin/activate
   pip install flask
   ```
3. **Run the Flask Server**:
   ```bash
   python3 app.py
   ```
   Or if the environment is not activated:
   ```bash
   .venv/bin/python app.py
   ```
4. **Access the App**:
   Open [http://localhost:5001](http://localhost:5001) in your web browser.


## Project Structure

- `app.py`: Flask application routes, feed fetching, XML Atom parsing, and caching logic.
- `templates/index.html`: Main HTML interface using semantic markup, native modal structures, and high-performance SVGs.
- `static/css/styles.css`: Dark mode layout, transitions, scrollbars, and aesthetic configurations.
- `static/js/main.js`: Main frontend logic including feed consumption, filtering, selection handling, character progression, and sharing trigger.

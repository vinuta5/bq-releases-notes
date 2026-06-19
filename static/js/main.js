// State Management
let state = {
    feed: [],
    filteredFeed: [],
    selectedUpdate: null,
    searchQuery: "",
    activeCategory: "all"
};

// SVG Icons Cache for dynamic injection
const ICONS = {
    check: `<svg class="icon icon-select-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3">
              <polyline points="20 6 9 17 4 12"></polyline>
            </svg>`
};

// DOM Elements
const btnRefresh = document.getElementById("btn-refresh");
const iconRefresh = document.getElementById("icon-refresh");
const iconSpinner = document.getElementById("icon-spinner");
const statusPulse = document.getElementById("status-pulse");
const lastFetchedText = document.getElementById("last-fetched-text");
const inputSearch = document.getElementById("input-search");
const btnClearSearch = document.getElementById("btn-clear-search");
const categoryFiltersList = document.getElementById("category-filters-list");
const feedContainer = document.getElementById("feed-container");
const feedCountBadge = document.getElementById("feed-count-badge");

// Composer DOM Elements
const composerEmpty = document.getElementById("composer-empty");
const composerActive = document.getElementById("composer-active");
const btnClearSelection = document.getElementById("btn-clear-selection");
const previewType = document.getElementById("preview-type");
const previewDate = document.getElementById("preview-date");
const previewBody = document.getElementById("preview-body");
const tweetTextarea = document.getElementById("tweet-textarea");
const btnTweet = document.getElementById("btn-tweet");
const charCountText = document.getElementById("char-count");
const charProgressCircle = document.getElementById("char-progress");

// Error Modal
const errorDialog = document.getElementById("error-dialog");
const errorMessage = document.getElementById("error-message");

// Progress Ring Configuration
const ringRadius = 10;
const ringCircumference = 2 * Math.PI * ringRadius;
charProgressCircle.style.strokeDasharray = `${ringCircumference} ${ringCircumference}`;
charProgressCircle.style.strokeDashoffset = ringCircumference;

// Page Initialization
document.addEventListener("DOMContentLoaded", () => {
    // Setup event listeners
    btnRefresh.addEventListener("click", () => fetchFeedData(true));
    inputSearch.addEventListener("input", handleSearchInput);
    btnClearSearch.addEventListener("click", clearSearch);
    tweetTextarea.addEventListener("input", updateComposerCharacterCount);
    btnTweet.addEventListener("click", shareOnX);
    btnClearSelection.addEventListener("click", clearSelection);
    
    // Category click handler
    categoryFiltersList.addEventListener("click", (e) => {
        if (e.target.classList.contains("filter-pill")) {
            // Remove active class from all pills
            document.querySelectorAll(".filter-pill").forEach(p => p.classList.remove("active"));
            // Add active to clicked
            e.target.classList.add("active");
            
            state.activeCategory = e.target.dataset.category;
            applyFilters();
        }
    });

    // Native dialog click-outside dismiss fallback for older browsers
    if (!('closedBy' in HTMLDialogElement.prototype)) {
        errorDialog.addEventListener('click', (event) => {
            if (event.target !== errorDialog) return;
            const rect = errorDialog.getBoundingClientRect();
            const isDialogContent = (
                rect.top <= event.clientY &&
                event.clientY <= rect.top + rect.height &&
                rect.left <= event.clientX &&
                event.clientX <= rect.left + rect.width
            );
            if (isDialogContent) return;
            errorDialog.close();
        });
    }

    // Initial feed fetch
    fetchFeedData(false);
});

// Fetch Release Notes Feed
async function fetchFeedData(force = false) {
    toggleLoadingState(true);
    
    try {
        const url = `/api/feed${force ? '?refresh=true' : ''}`;
        const response = await fetch(url);
        
        if (!response.ok) {
            throw new Error(`Server returned status code: ${response.status}`);
        }
        
        const data = await response.json();
        
        if (data.success) {
            state.feed = data.feed.entries;
            
            // Format and display the last fetched timestamp
            const fetchDate = new Date(data.last_fetched);
            lastFetchedText.textContent = `Updated: ${fetchDate.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}`;
            
            // Reset status color
            statusPulse.className = "pulse-indicator success";
            
            applyFilters();
        } else {
            throw new Error(data.error || "Unknown server error");
        }
    } catch (error) {
        console.error("Error fetching release notes:", error);
        statusPulse.className = "pulse-indicator"; // Gray/Inactive indicator
        showError(`Could not refresh the release notes: ${error.message}`);
    } finally {
        toggleLoadingState(false);
    }
}

// UI Loader Toggle
function toggleLoadingState(isLoading) {
    if (isLoading) {
        btnRefresh.disabled = true;
        iconRefresh.classList.add("spinner-hidden");
        iconSpinner.classList.remove("spinner-hidden");
    } else {
        btnRefresh.disabled = false;
        iconRefresh.classList.remove("spinner-hidden");
        iconSpinner.classList.add("spinner-hidden");
    }
}

// Display error modal dialog
function showError(msg) {
    errorMessage.textContent = msg;
    errorDialog.showModal();
}

// Utility: extract plain text from HTML snippet
function stripHtml(html) {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    
    // Add extra custom spacing for lists and block level components
    // for clean text conversion.
    const blocks = doc.querySelectorAll('p, li, h3');
    blocks.forEach(b => {
        b.innerHTML = b.innerHTML + '\n';
    });
    
    let text = doc.body.textContent || "";
    // Clean up excessive whitespace
    text = text.replace(/\n\s*\n/g, '\n\n').trim();
    return text;
}

// Filter and Search Logic
function handleSearchInput(e) {
    state.searchQuery = e.target.value.toLowerCase();
    
    // Toggle close button visibility
    if (state.searchQuery) {
        btnClearSearch.style.display = "block";
    } else {
        btnClearSearch.style.display = "none";
    }
    
    applyFilters();
}

function clearSearch() {
    inputSearch.value = "";
    state.searchQuery = "";
    btnClearSearch.style.display = "none";
    applyFilters();
}

function applyFilters() {
    let filtered = [...state.feed];
    
    // 1. Filter by category pill selection
    if (state.activeCategory !== "all") {
        filtered = filtered.filter(item => item.type.toLowerCase() === state.activeCategory);
    }
    
    // 2. Filter by search query text
    if (state.searchQuery) {
        filtered = filtered.filter(item => {
            const dateMatch = item.date.toLowerCase().includes(state.searchQuery);
            const typeMatch = item.type.toLowerCase().includes(state.searchQuery);
            const bodyTextMatch = stripHtml(item.body).toLowerCase().includes(state.searchQuery);
            return dateMatch || typeMatch || bodyTextMatch;
        });
    }
    
    state.filteredFeed = filtered;
    renderFeed();
}

// Render Feed list inside container
function renderFeed() {
    feedContainer.innerHTML = "";
    
    if (state.filteredFeed.length === 0) {
        feedCountBadge.textContent = "0 Updates";
        feedContainer.innerHTML = `
            <div class="empty-state">
                <svg class="empty-illustration-feed" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
                <h3>No Release Notes Found</h3>
                <p>Try modifying your keyword search or category filter criteria.</p>
            </div>
        `;
        return;
    }
    
    feedCountBadge.textContent = `${state.filteredFeed.length} Updates`;
    
    // Group updates by date string (e.g. "June 17, 2026")
    const grouped = {};
    state.filteredFeed.forEach(item => {
        if (!grouped[item.date]) {
            grouped[item.date] = [];
        }
        grouped[item.date].push(item);
    });
    
    // Create elements
    for (const date in grouped) {
        const dayGroup = document.createElement("div");
        dayGroup.className = "day-group";
        
        const groupTitle = document.createElement("div");
        groupTitle.className = "day-group-title";
        groupTitle.textContent = date;
        dayGroup.appendChild(groupTitle);
        
        grouped[date].forEach(item => {
            const card = document.createElement("div");
            card.className = `update-card ${state.selectedUpdate && state.selectedUpdate.id === item.id ? 'selected' : ''}`;
            card.dataset.id = item.id;
            
            // Build card inner HTML structure
            card.innerHTML = `
                <div class="card-header-row">
                    <div class="type-badge-container">
                        <span class="type-badge type-${item.type.toLowerCase()}">${item.type}</span>
                    </div>
                    <div class="selection-action">
                        <button class="card-select-btn" aria-label="Select update for X">
                            ${ICONS.check}
                            <span>${state.selectedUpdate && state.selectedUpdate.id === item.id ? 'Selected' : 'Select to Tweet'}</span>
                        </button>
                    </div>
                </div>
                <div class="card-body">
                    ${item.body}
                </div>
            `;
            
            // Event listener to select for tweet
            card.addEventListener("click", (e) => {
                // If user clicks a link inside the card body, let it navigate as normal, don't trigger selection
                if (e.target.tagName.toLowerCase() === 'a') {
                    return;
                }
                selectUpdate(item);
            });
            
            dayGroup.appendChild(card);
        });
        
        feedContainer.appendChild(dayGroup);
    }
}

// Select Update and populate composer
function selectUpdate(item) {
    // If clicking already selected item, deselect it
    if (state.selectedUpdate && state.selectedUpdate.id === item.id) {
        clearSelection();
        return;
    }
    
    state.selectedUpdate = item;
    
    // Update active state in feed cards
    document.querySelectorAll(".update-card").forEach(c => {
        if (c.dataset.id === item.id) {
            c.classList.add("selected");
            const btnText = c.querySelector(".card-select-btn span");
            if (btnText) btnText.textContent = "Selected";
        } else {
            c.classList.remove("selected");
            const btnText = c.querySelector(".card-select-btn span");
            if (btnText) btnText.textContent = "Select to Tweet";
        }
    });
    
    // Toggle composer view
    composerEmpty.style.display = "none";
    composerActive.style.display = "flex";
    btnClearSelection.style.display = "block";
    
    // Set preview details
    previewType.textContent = item.type;
    previewType.className = `preview-type-badge type-${item.type.toLowerCase()}`;
    previewDate.textContent = item.date;
    previewBody.innerHTML = item.body;
    
    // Generate initial tweet draft
    generateTweetDraft(item);
}

// Clear selected item
function clearSelection() {
    state.selectedUpdate = null;
    
    // Remove active styles from card elements
    document.querySelectorAll(".update-card").forEach(c => {
        c.classList.remove("selected");
        const btnText = c.querySelector(".card-select-btn span");
        if (btnText) btnText.textContent = "Select to Tweet";
    });
    
    composerEmpty.style.display = "flex";
    composerActive.style.display = "none";
    btnClearSelection.style.display = "none";
}

// Draft generation logic (incorporating strict limits and smart truncation)
function generateTweetDraft(item) {
    const rawText = stripHtml(item.body);
    const dateStr = item.date;
    const updateType = item.type;
    const detailsUrl = item.url;
    
    // Format prefix: "BigQuery Update ([Date]) - [Type]: "
    const prefix = `BigQuery Update (${dateStr}) • [${updateType}]: `;
    
    // Format suffix: "\n\nDetails: [URL] #BigQuery #GoogleCloud"
    // (A default developer tag is helpful for visibility)
    const suffix = `\n\nDetails: ${detailsUrl} #BigQuery #GoogleCloud`;
    
    // Standard Twitter post character limit is 280
    const maxTextLength = 280 - prefix.length - suffix.length;
    
    let trimmedText = rawText;
    if (rawText.length > maxTextLength) {
        // Truncate cleanly at word boundary
        const cutoff = maxTextLength - 3; // reserve 3 chars for ellipsis '...'
        let truncated = rawText.substring(0, cutoff);
        // Find last space to not cut word in half
        const lastSpace = truncated.lastIndexOf(" ");
        if (lastSpace > cutoff - 20) { // only trim to space if it's reasonably close
            truncated = truncated.substring(0, lastSpace);
        }
        trimmedText = truncated + "...";
    }
    
    tweetTextarea.value = `${prefix}${trimmedText}${suffix}`;
    updateComposerCharacterCount();
}

// Live update counter and circular progress animation
function updateComposerCharacterCount() {
    const textLength = tweetTextarea.value.length;
    const limit = 280;
    
    charCountText.textContent = `${textLength} / ${limit}`;
    
    // Progress Ring Calculations
    let progress = Math.min(textLength / limit, 1);
    const offset = ringCircumference - (progress * ringCircumference);
    charProgressCircle.style.strokeDashoffset = offset;
    
    // Style UI indicators depending on limits
    if (textLength > limit) {
        charCountText.className = "char-count error";
        charProgressCircle.style.stroke = "#ef4444"; // Red progress color
        btnTweet.disabled = true;
        btnTweet.style.opacity = 0.5;
        btnTweet.style.cursor = "not-allowed";
    } else if (textLength > limit - 20) {
        charCountText.className = "char-count warning";
        charProgressCircle.style.stroke = "#f59e0b"; // Orange progress color
        btnTweet.disabled = false;
        btnTweet.style.opacity = 1;
        btnTweet.style.cursor = "pointer";
    } else {
        charCountText.className = "char-count";
        charProgressCircle.style.stroke = "#3b82f6"; // Blue progress color
        btnTweet.disabled = false;
        btnTweet.style.opacity = 1;
        btnTweet.style.cursor = "pointer";
    }
}

// Share to X Web Intent integration
function shareOnX() {
    const text = tweetTextarea.value;
    const intentUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
    
    // Open intent URL in new tab / window popup
    window.open(intentUrl, "_blank", "width=550,height=420,referrerpolicy=no-referrer");
}

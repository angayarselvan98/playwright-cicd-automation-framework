# Flipkart Product Search Test Plan

## Application Overview

Test plan for product search on https://www.flipkart.com/. Observed: a Login modal (phone number, Continue disabled, close button labelled "✕") overlays the home page on first load. The search box is a textbox named "Search for Products, Brands and More" with a search icon button of the same name. Typing "apple" shows suggestions (apple watch, apple airpods, All Apple MacBooks, apple earphones wired, apple mobile, apple wired headset). Submitting goes to /search?q=apple&... with title "Apple- Buy Products Online...", heading "Showing 1 – 24 of 430 results for "apple"", Sort By (Relevance, Popularity, Price Low to High, Price High to Low, Newest First), a filter sidebar (Brand, Price, RAM, etc.), and cards with name, rating, rating/review counts, price, strike-through price and discount. A nonsense term (zzxqwvkj123) was auto-corrected to "zzxqwvkj" and showed 3,505 loosely related results with a "Show results for zzxqwvkj123 instead" link. Result counts and products are dynamic, so assert patterns, not exact values.

## Test Scenarios

### 1. Flipkart Product Search

**Seed:** `tests/seed.spec.ts`

#### 1.1. Search for apple with Enter shows Apple products

**File:** `tests/flipkart-search/search-apple-enter.spec.ts`

**Steps:**
  1. Navigate to https://www.flipkart.com/ and dismiss the login popup if shown
    - expect: Home page loads; search box visible
  2. Click the search box and type 'apple', then press Enter
    - expect: URL contains /search?q=apple
    - expect: Page title starts with 'Apple'
    - expect: Heading matches 'Showing 1 – N of M results for "apple"'
    - expect: Most visible product names contain 'Apple' (e.g. Apple iPhone 17)

#### 1.2. Dismiss login popup on first load

**File:** `tests/flipkart-search/dismiss-login-popup.spec.ts`

**Steps:**
  1. Open the home page in a fresh context
    - expect: Login modal may appear with phone field and disabled Continue button (conditional; do not fail if absent)
  2. Click the '✕' close button
    - expect: Modal closes
    - expect: Search box is clickable and usable
  3. Press Escape/click outside if modal re-appears (optional)
    - expect: Search still works without logging in

#### 1.3. Search suggestions/autocomplete for apple

**File:** `tests/flipkart-search/autocomplete.spec.ts`

**Steps:**
  1. Type 'apple' character by character into the search box
    - expect: A dropdown lists suggestions containing 'apple' (e.g. apple watch, apple airpods, apple mobile)
  2. Click the 'apple mobile' suggestion
    - expect: Navigates to a results page for the suggested term
    - expect: Results relate to Apple mobiles
  3. Clear the box, type 'appl' and observe
    - expect: Suggestions still shown and relevant

#### 1.4. Submit search via search icon vs Enter

**File:** `tests/flipkart-search/submit-methods.spec.ts`

**Steps:**
  1. Type 'apple' and click the search icon button
    - expect: Results page for 'apple' loads
  2. Return home, type 'apple' and press Enter
    - expect: Same results heading and URL query as with the icon; counts comparable

#### 1.5. Results heading, count and breadcrumb

**File:** `tests/flipkart-search/results-heading.spec.ts`

**Steps:**
  1. Search 'apple'
    - expect: Heading 'Showing 1 – 24 of N results for "apple"' with N a positive number
    - expect: Breadcrumb shows Home > category (e.g. Mobiles & Accessories > Mobiles)

#### 1.6. Product cards show name, price and rating

**File:** `tests/flipkart-search/product-cards.spec.ts`

**Steps:**
  1. Search 'apple' and inspect the first several cards
    - expect: Each card has product name, price in ₹ format, and a rating (e.g. 4.6) with ratings/reviews counts
    - expect: Discounted items show original price and % off
    - expect: Product image is present

#### 1.7. Filter results by Brand Apple

**File:** `tests/flipkart-search/filter-brand.spec.ts`

**Steps:**
  1. Search 'apple', in the left filters select Brand > Apple checkbox
    - expect: Results refresh; all products are Apple; heading count updates
    - expect: Filter chip/URL param reflects the brand
  2. Uncheck the filter
    - expect: Original results restored

#### 1.8. Filter by price range

**File:** `tests/flipkart-search/filter-price.spec.ts`

**Steps:**
  1. Search 'apple', set the price Min to ₹30000 and Max to ₹30000+ (or choose a range)
    - expect: All displayed prices fall within the chosen range
    - expect: Count updates

#### 1.9. Sort results by price low to high and high to low

**File:** `tests/flipkart-search/sort.spec.ts`

**Steps:**
  1. Search 'apple' and click 'Price -- Low to High'
    - expect: URL has sort=price_asc
    - expect: Prices of the first cards are in ascending order
  2. Click 'Price -- High to Low'
    - expect: Prices are in descending order
  3. Click 'Relevance'
    - expect: Default ordering restored

#### 1.10. Open a product from search results

**File:** `tests/flipkart-search/open-product.spec.ts`

**Steps:**
  1. Search 'apple' and click the first product card (may open in a new tab)
    - expect: Product detail page /p/... opens
    - expect: Title matches the clicked card name
    - expect: Price, rating, Add to cart / Buy now are visible
  2. Navigate back (or close the tab)
    - expect: Results page is retained with same query

#### 1.11. Empty search submission

**File:** `tests/flipkart-search/empty-search.spec.ts`

**Steps:**
  1. On the home page click the search box and press Enter with no text; also click the search icon
    - expect: No error page; stays on home page or shows no navigation
    - expect: No crash or console-visible failure for the user

#### 1.12. Whitespace and special character searches

**File:** `tests/flipkart-search/invalid-input.spec.ts`

**Steps:**
  1. Search for '   ' (spaces only)
    - expect: Treated as empty; no navigation or a graceful page
  2. Search for '<script>alert(1)</script>' and '!@#$%^&*'
    - expect: No script executes or dialog appears; page shows graceful results or no-results message; text is escaped
  3. Search for a 300-character string
    - expect: Page handles it without error

#### 1.13. No-results / gibberish search

**File:** `tests/flipkart-search/no-results.spec.ts`

**Steps:**
  1. Search 'zzxqwvkj123'
    - expect: Page loads without error
    - expect: Either a no-results message or auto-correction notice appears (observed: results for 'zzxqwvkj' with a 'Show results for zzxqwvkj123 instead' link)
  2. Click 'Show results for zzxqwvkj123 instead' if present
    - expect: Query switches to the original term

#### 1.14. Case-insensitivity and query variants

**File:** `tests/flipkart-search/case-variants.spec.ts`

**Steps:**
  1. Search 'APPLE', 'Apple', 'apple iphone 15'
    - expect: Results for APPLE/Apple are equivalent to 'apple'
    - expect: 'apple iphone 15' returns iPhone 15 products first

#### 1.15. Search box retains query and allows new search from results page

**File:** `tests/flipkart-search/refine-search.spec.ts`

**Steps:**
  1. After searching 'apple', check the search box value, then replace it with 'apple watch' and press Enter
    - expect: Search box shows the previous query
    - expect: New results for 'apple watch' show watch products

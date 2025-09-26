from playwright.sync_api import sync_playwright
import json, os, uuid, random
from pathlib import Path

# ------------------ UTILS ------------------
def ensure_dir(path: str):
    Path(path).mkdir(parents=True, exist_ok=True)

# ------------------ PLANNER ------------------
def generate_candidate_tests():
    strategies = [
        "greedy_pair_first",
        "greedy_highest_index",
        "diagonal_first",
        "sum10_prefer_same",
        "randomized",
        "wrap_aware"
    ]
    tests = []
    for i in range(20):  # generate 20 tests
        tests.append({
            "id": f"test_{i}",
            "strategy": strategies[i % len(strategies)],
            "max_steps": 15 + (i % 5) * 5
        })
    return tests

# ------------------ RANKER ------------------
def rank_and_select(tests, top_n=10):
    def score(t):
        score = t["max_steps"]
        if "wrap" in t["strategy"]:
            score += 20
        if "inactive" in t["strategy"]:
            score += 10
        return score
    tests = sorted(tests, key=score, reverse=True)
    return tests[:top_n]

# ------------------ GRID PARSER ------------------
class GridCell:
    def __init__(self, r, c, value, active=True, el=None):
        self.r, self.c, self.value, self.active, self.el = r, c, value, active, el

def parse_grid(page):
    """Parse the grid and skip blurred/cleared/empty cells."""
    cells = page.query_selector_all("#main-game-grid .grid-cell")
    parsed = []
    for idx, el in enumerate(cells):
        txt_el = el.query_selector(".number-text")
        txt = txt_el.inner_text().strip() if txt_el else ""

        classes = el.get_attribute("class") or ""
        # A cell is active only if it is NOT blurred, NOT cleared, and has a digit
        if txt.isdigit() and "blurred" not in classes and "cleared" not in classes:
            active = True
            value = int(txt)
        else:
            active = False
            value = None

        parsed.append(
            GridCell(
                idx // 9,
                idx % 9,
                value,
                active,
                el,
            )
        )
    return parsed

# ------------------ VALIDATION ------------------
def valid_link(a, b, cells):
    """Check if two cells are actually linkable (no active blockers)."""
    if a.r == b.r:  # same row
        cmin, cmax = sorted([a.c, b.c])
        between = [c for c in cells if c.r == a.r and cmin < c.c < cmax and c.active]
        return len(between) == 0
    if a.c == b.c:  # same column
        rmin, rmax = sorted([a.r, b.r])
        between = [c for c in cells if c.c == a.c and rmin < c.r < rmax and c.active]
        return len(between) == 0
    # Allow diagonals
    if abs(a.r - b.r) == abs(a.c - b.c):
        rdir = 1 if b.r > a.r else -1
        cdir = 1 if b.c > a.c else -1
        r, c = a.r + rdir, a.c + cdir
        while r != b.r and c != b.c:
            if any(cc.r == r and cc.c == c and cc.active for cc in cells):
                return False
            r += rdir
            c += cdir
        return True
    return False

def find_pairs(cells):
    """Find all valid pairs that are either same or sum=10."""
    pairs = []
    actives = [c for c in cells if c.active]
    for i in range(len(actives)):
        for j in range(i + 1, len(actives)):
            a, b = actives[i], actives[j]
            if not valid_link(a, b, cells):
                continue
            if a.value == b.value:
                pairs.append((a, b, "same"))
            elif a.value + b.value == 10:
                pairs.append((a, b, "sum10"))
    return pairs

def select_pair(pairs, strategy):
    if not pairs:
        return None
    if strategy == "greedy_highest_index":
        return pairs[-1]
    if strategy == "diagonal_first":
        for p in pairs:
            if p[0].r != p[1].r and p[0].c != p[1].c:
                return p
    if strategy == "sum10_prefer_same":
        for p in pairs:
            if p[2] == "same":
                return p
    if strategy == "randomized":
        return random.choice(pairs)
    return pairs[0]

# ------------------ EXECUTOR ------------------
def execute_test(page, test, artifact_dir="artifacts"):
    run_id = f"{test['id']}_{uuid.uuid4().hex[:6]}"
    out_dir = os.path.join(artifact_dir, run_id)
    ensure_dir(out_dir)

    results = {"test_id": test["id"], "strategy": test["strategy"], "steps": []}
    clicked_cells = set()  # track already clicked cells

    cells = parse_grid(page)

    # Skip if grid not ready
    if len(cells) < 81:  # 9x9 = 81 cells expected in main grid
        print(f"⏭ Skipping {test['id']} because main-game grid not ready ({len(cells)} cells)")
        return results

    steps = 0
    while steps < test["max_steps"]:
        pairs = find_pairs(cells)
        if not pairs:
            break

        pair = select_pair(pairs, test["strategy"])
        if not pair:
            break

        a, b, reason = pair

        # Skip if either cell was already clicked before
        if (a.r, a.c) in clicked_cells or (b.r, b.c) in clicked_cells:
            # mark as unusable and continue
            cells = parse_grid(page)
            continue

        try:
            a.el.click(force=True)
            page.wait_for_timeout(200)
            b.el.click(force=True)
            page.wait_for_timeout(300)

            clicked_cells.add((a.r, a.c))
            clicked_cells.add((b.r, b.c))

            page.screenshot(path=os.path.join(out_dir, f"step_{steps}.png"))
            results["steps"].append({
                "step": steps,
                "pair": (a.value, b.value),
                "reason": reason
            })
        except Exception as e:
            results["steps"].append({"error": str(e)})
            break

        # re-parse grid after removing
        cells = parse_grid(page)
        steps += 1

    with open(os.path.join(out_dir, "result.json"), "w") as f:
        json.dump(results, f, indent=2)

    return results

# ------------------ MAIN ------------------
def run(playwright):
    browser = playwright.chromium.launch(headless=False, slow_mo=400)
    page = browser.new_page()
    page.goto("https://play.ezygamers.com/")

    # Skip tutorial completely
    try:
        page.click("button[data-lang-code='en']")
        while True:
            clicked = False
            try:
                highlight = page.wait_for_selector(".grid-cell.tutorial-initial-highlight", timeout=2000)
                if highlight:
                    highlight.click(force=True)
                    clicked = True
            except:
                pass

            plus = page.query_selector("#add-btn-tutorial")
            if plus and plus.is_visible():
                plus.click(force=True)
                clicked = True

            clear_btn = page.query_selector("button:has-text('Clear the board numbers')")
            if clear_btn:
                clear_btn.click(force=True)
                clicked = True

            if not clicked:
                break
    except:
        pass

    # ⏳ Wait until main-game grid appears
    print("⏳ Waiting for main game grid...")
    page.wait_for_selector("#main-game-grid .grid-cell", timeout=60000)
    print("✅ Main game grid detected, starting tests...")

    # --- Planner + Ranker ---
    candidates = generate_candidate_tests()
    top_tests = rank_and_select(candidates)
    print("Top tests selected:", [t["id"] for t in top_tests])

    # --- Executor ---
    all_results = []
    for test in top_tests[:3]:  # run 3 for demo
        print(f"👉 Running {test['id']} ({test['strategy']})")
        res = execute_test(page, test)
        all_results.append(res)

    # --- Reporter ---
    with open("final_report.json", "w") as f:
        json.dump(all_results, f, indent=2)
    print("✅ Final report written to final_report.json")

    page.wait_for_timeout(5000)
    browser.close()

# ------------------ ENTRY ------------------
with sync_playwright() as p:
    run(p)

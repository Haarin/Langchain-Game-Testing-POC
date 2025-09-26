"""
ExecutorAgent - Playwright-based test execution for puzzle game
Based on the user's original Playwright code
"""
import asyncio
import json
import uuid
import random
import os
from datetime import datetime
from typing import Dict, List, Optional
from playwright.async_api import async_playwright, Page, Browser
from pathlib import Path

class GridCell:
    def __init__(self, r, c, value, active=True, element=None):
        self.r = r
        self.c = c  
        self.value = value
        self.active = active
        self.element = element

class ArtifactCollector:
    def __init__(self, agent_id: str, artifacts_dir: str = "artifacts"):
        self.agent_id = agent_id
        self.artifacts_dir = Path(artifacts_dir)
        self.artifacts_dir.mkdir(exist_ok=True)
        
        # Create subdirectories
        (self.artifacts_dir / "screenshots").mkdir(exist_ok=True)
        (self.artifacts_dir / "dom_snapshots").mkdir(exist_ok=True)
        (self.artifacts_dir / "console_logs").mkdir(exist_ok=True)
        (self.artifacts_dir / "network_logs").mkdir(exist_ok=True)
        
        self.console_logs = []
        self.network_logs = []
    
    async def capture_screenshot(self, page: Page, step_id: str) -> str:
        """Capture screenshot at current step"""
        filename = f"screenshot_{self.agent_id}_{step_id}.png"
        filepath = self.artifacts_dir / "screenshots" / filename
        await page.screenshot(path=filepath)
        return str(filepath)
    
    async def capture_dom_snapshot(self, page: Page, step_id: str) -> str:
        """Capture DOM state"""
        filename = f"dom_{self.agent_id}_{step_id}.json"
        filepath = self.artifacts_dir / "dom_snapshots" / filename
        
        # Get page content and basic info
        content = await page.content()
        url = page.url
        title = await page.title()
        
        dom_data = {
            "timestamp": datetime.now().isoformat(),
            "url": url,
            "title": title,
            "content_length": len(content),
            "step_id": step_id
            # Note: Full HTML content can be very large, so we store metadata
            # In production, you might want to store the full content or key elements
        }
        
        with open(filepath, 'w') as f:
            json.dump(dom_data, f, indent=2)
        
        return str(filepath)
    
    def log_console(self, message: Dict):
        """Log console message"""
        self.console_logs.append({
            "timestamp": datetime.now().isoformat(),
            "type": message.get("type", "log"),
            "text": str(message.get("text", "")),
            "location": message.get("location", {})
        })
    
    def log_network(self, request_data: Dict):
        """Log network request"""
        self.network_logs.append({
            "timestamp": datetime.now().isoformat(),
            "url": request_data.get("url", ""),
            "method": request_data.get("method", ""),
            "status": request_data.get("status", 0),
            "response_time": request_data.get("response_time", 0)
        })
    
    async def save_console_logs(self, step_id: str) -> str:
        """Save console logs to file"""
        filename = f"console_{self.agent_id}_{step_id}.json"
        filepath = self.artifacts_dir / "console_logs" / filename
        
        with open(filepath, 'w') as f:
            json.dump(self.console_logs, f, indent=2)
        
        return str(filepath)
    
    async def save_network_logs(self, step_id: str) -> str:
        """Save network logs to file"""
        filename = f"network_{self.agent_id}_{step_id}.json"
        filepath = self.artifacts_dir / "network_logs" / filename
        
        with open(filepath, 'w') as f:
            json.dump(self.network_logs, f, indent=2)
        
        return str(filepath)

class ExecutorAgent:
    def __init__(self, agent_id: str = None):
        self.agent_id = agent_id or f"agent_{uuid.uuid4().hex[:6]}"
        self.artifact_collector = ArtifactCollector(self.agent_id)
        self.browser: Optional[Browser] = None
        self.page: Optional[Page] = None
        self.grid_cells = []
        self.current_step = 0
        self.total_steps = 0
        self.artifacts = {
            "screenshots": [],
            "dom_snapshots": [],
            "console_logs": [],
            "network_logs": []
        }
        
    async def setup_browser(self, headless: bool = True):
        """Initialize browser and page"""
        playwright = await async_playwright().start()
        self.browser = await playwright.chromium.launch(
            headless=headless,
            slow_mo=200  # Slow down for better observation
        )
        self.page = await self.browser.new_page()
        
        # Set up console and network logging
        self.page.on("console", lambda msg: self.artifact_collector.log_console({
            "type": msg.type,
            "text": msg.text,
            "location": msg.location
        }))
        
        # Add request logging
        self.page.on("request", lambda request: self.artifact_collector.log_network({
            "url": request.url,
            "method": request.method
        }))
        
        self.page.on("response", lambda response: self.artifact_collector.log_network({
            "url": response.url,
            "method": response.request.method,
            "status": response.status,
            "response_time": 0  # Would need timing logic for real measurement
        }))
    
    async def navigate_to_game(self, game_url: str = "https://play.ezygamers.com/"):
        """Navigate to game and skip tutorial"""
        if not self.page:
            raise RuntimeError("Browser not set up. Call setup_browser() first.")
        
        await self.page.goto(game_url)
        
        # Skip tutorial (based on user's original code)
        try:
            # Select language
            await self.page.click("button[data-lang-code='en']")
            
            # Skip tutorial steps
            tutorial_attempts = 0
            while tutorial_attempts < 10:  # Prevent infinite loop
                clicked = False
                
                try:
                    # Click highlighted tutorial cells
                    highlight = await self.page.wait_for_selector(
                        ".grid-cell.tutorial-initial-highlight", 
                        timeout=2000
                    )
                    if highlight:
                        await highlight.click(force=True)
                        clicked = True
                except:
                    pass
                
                # Click add button
                try:
                    plus = await self.page.query_selector("#add-btn-tutorial")
                    if plus and await plus.is_visible():
                        await plus.click(force=True)
                        clicked = True
                except:
                    pass
                
                # Click clear board button
                try:
                    clear_btn = await self.page.query_selector("button:has-text('Clear the board numbers')")
                    if clear_btn:
                        await clear_btn.click(force=True)
                        clicked = True
                except:
                    pass
                
                if not clicked:
                    break
                    
                tutorial_attempts += 1
                await asyncio.sleep(0.5)
                
        except Exception as e:
            print(f"Tutorial skip failed: {e}")
        
        # Wait for main game grid
        await self.page.wait_for_selector("#main-game-grid .grid-cell", timeout=30000)
        await asyncio.sleep(2)  # Let grid stabilize
    
    def parse_grid(self) -> List[GridCell]:
        """Parse the current grid state (synchronous version for async context)"""
        # This would need to be async in real implementation
        # For now, simulating grid parsing
        return []
    
    async def parse_grid_async(self) -> List[GridCell]:
        """Parse the game grid and identify active cells"""
        if not self.page:
            return []
        
        cells = await self.page.query_selector_all("#main-game-grid .grid-cell")
        parsed = []
        
        for idx, element in enumerate(cells):
            try:
                txt_element = await element.query_selector(".number-text")
                txt = await txt_element.inner_text() if txt_element else ""
                
                classes = await element.get_attribute("class") or ""
                
                # Cell is active if it has a digit and is not blurred/cleared
                if txt.strip().isdigit() and "blurred" not in classes and "cleared" not in classes:
                    active = True
                    value = int(txt.strip())
                else:
                    active = False
                    value = None
                
                parsed.append(GridCell(
                    r=idx // 9,  # Assuming 9x9 grid
                    c=idx % 9,
                    value=value,
                    active=active,
                    element=element
                ))
            except Exception as e:
                print(f"Error parsing cell {idx}: {e}")
                continue
        
        return parsed
    
    def valid_link(self, a: GridCell, b: GridCell, cells: List[GridCell]) -> bool:
        """Check if two cells can be linked (no blockers between them)"""
        if a.r == b.r:  # Same row
            cmin, cmax = sorted([a.c, b.c])
            blockers = [c for c in cells if c.r == a.r and cmin < c.c < cmax and c.active]
            return len(blockers) == 0
        
        if a.c == b.c:  # Same column
            rmin, rmax = sorted([a.r, b.r])
            blockers = [c for c in cells if c.c == a.c and rmin < c.r < rmax and c.active]
            return len(blockers) == 0
        
        # Diagonal check
        if abs(a.r - b.r) == abs(a.c - b.c):
            rdir = 1 if b.r > a.r else -1
            cdir = 1 if b.c > a.c else -1
            r, c = a.r + rdir, a.c + cdir
            
            while r != b.r and c != b.c:
                if any(cell.r == r and cell.c == c and cell.active for cell in cells):
                    return False
                r += rdir
                c += cdir
            return True
        
        return False
    
    def find_pairs(self, cells: List[GridCell]) -> List[tuple]:
        """Find all valid pairs (same number or sum=10)"""
        pairs = []
        active_cells = [c for c in cells if c.active and c.value is not None]
        
        for i in range(len(active_cells)):
            for j in range(i + 1, len(active_cells)):
                a, b = active_cells[i], active_cells[j]
                
                if not self.valid_link(a, b, cells):
                    continue
                
                if a.value == b.value:
                    pairs.append((a, b, "same"))
                elif a.value + b.value == 10:
                    pairs.append((a, b, "sum10"))
        
        return pairs
    
    def select_pair(self, pairs: List[tuple], strategy: str) -> Optional[tuple]:
        """Select a pair based on strategy"""
        if not pairs:
            return None
        
        if strategy == "greedy_highest_index":
            return pairs[-1]
        elif strategy == "diagonal_first":
            for pair in pairs:
                a, b = pair[0], pair[1]
                if a.r != b.r and a.c != b.c:
                    return pair
        elif strategy == "sum10_prefer_same":
            for pair in pairs:
                if pair[2] == "same":
                    return pair
        elif strategy == "randomized":
            return random.choice(pairs)
        
        return pairs[0]  # Default: first pair
    
    async def execute_test(self, strategy: str, max_steps: int = 15) -> Dict:
        """Execute a test using the specified strategy"""
        if not self.page:
            raise RuntimeError("Browser not set up")
        
        test_id = f"{self.agent_id}_{uuid.uuid4().hex[:6]}"
        results = {
            "test_id": test_id,
            "agent_id": self.agent_id,
            "strategy": strategy,
            "steps": [],
            "artifacts": [],
            "status": "running",
            "start_time": datetime.now().isoformat()
        }
        
        clicked_positions = set()  # Track clicked positions to avoid re-clicking
        
        for step in range(max_steps):
            try:
                # Capture artifacts at each step
                step_id = f"step_{step}"
                
                # Screenshot
                screenshot_path = await self.artifact_collector.capture_screenshot(self.page, step_id)
                results["artifacts"].append(os.path.basename(screenshot_path))
                
                # DOM snapshot
                dom_path = await self.artifact_collector.capture_dom_snapshot(self.page, step_id)
                results["artifacts"].append(os.path.basename(dom_path))
                
                # Parse current grid
                cells = await self.parse_grid_async()
                if len(cells) < 81:  # Validate grid
                    break
                
                # Find available pairs
                pairs = self.find_pairs(cells)
                if not pairs:
                    break
                
                # Select pair based on strategy
                selected_pair = self.select_pair(pairs, strategy)
                if not selected_pair:
                    break
                
                a, b, reason = selected_pair
                
                # Skip if we've already clicked these positions
                if (a.r, a.c) in clicked_positions or (b.r, b.c) in clicked_positions:
                    continue
                
                # Execute the clicks
                if a.element and b.element:
                    await a.element.click(force=True)
                    await asyncio.sleep(0.2)
                    await b.element.click(force=True)
                    await asyncio.sleep(0.3)
                    
                    clicked_positions.add((a.r, a.c))
                    clicked_positions.add((b.r, b.c))
                    
                    results["steps"].append({
                        "step": step,
                        "pair": [a.value, b.value],
                        "positions": [(a.r, a.c), (b.r, b.c)],
                        "reason": reason,
                        "timestamp": datetime.now().isoformat()
                    })
                
                # Small delay between moves
                await asyncio.sleep(0.5)
                
            except Exception as e:
                results["steps"].append({
                    "step": step,
                    "error": str(e),
                    "timestamp": datetime.now().isoformat()
                })
                break
        
        # Save final logs
        console_path = await self.artifact_collector.save_console_logs(test_id)
        network_path = await self.artifact_collector.save_network_logs(test_id)
        results["artifacts"].extend([
            os.path.basename(console_path),
            os.path.basename(network_path)
        ])
        
        results["status"] = "completed"
        results["end_time"] = datetime.now().isoformat()
        results["total_steps"] = len([s for s in results["steps"] if "error" not in s])
        
        return results
    
    async def cleanup(self):
        """Close browser and cleanup resources"""
        if self.context:
            await self.context.close()
        if self.browser:
            await self.browser.close()
        if hasattr(self, 'playwright'):
            await self.playwright.stop()
    
    async def capture_screenshot(self, path: str):
        """Capture screenshot to specified path"""
        if self.page:
            await self.page.screenshot(path=path)
            
    async def execute_step(self, step_description: str):
        """Execute a single test step based on description"""
        try:
            # Parse step description to determine action
            if "click" in step_description.lower() and "cell" in step_description.lower():
                # Click on a cell
                if "random" in step_description.lower():
                    # Click random cell
                    if self.grid_cells:
                        random_cell = random.choice(self.grid_cells)
                        await random_cell.element.click()
                        return True, f"Clicked random cell at ({random_cell.r}, {random_cell.c}) with value {random_cell.value}"
                elif "highest" in step_description.lower() or "max" in step_description.lower():
                    # Click highest value cell
                    if self.grid_cells:
                        highest_cell = max(self.grid_cells, key=lambda c: int(c.value) if c.value.isdigit() else 0)
                        await highest_cell.element.click()
                        return True, f"Clicked highest value cell at ({highest_cell.r}, {highest_cell.c}) with value {highest_cell.value}"
                elif "lowest" in step_description.lower() or "min" in step_description.lower():
                    # Click lowest value cell
                    if self.grid_cells:
                        lowest_cell = min(self.grid_cells, key=lambda c: int(c.value) if c.value.isdigit() else float('inf'))
                        await lowest_cell.element.click()
                        return True, f"Clicked lowest value cell at ({lowest_cell.r}, {lowest_cell.c}) with value {lowest_cell.value}"
                else:
                    # Default to random cell click
                    if self.grid_cells:
                        random_cell = random.choice(self.grid_cells)
                        await random_cell.element.click()
                        return True, f"Clicked cell at ({random_cell.r}, {random_cell.c}) with value {random_cell.value}"
            
            elif "restart" in step_description.lower() or "reset" in step_description.lower():
                # Click restart button
                restart_button = await self.page.query_selector(".restart-button") or await self.page.query_selector("button:has-text('Restart')")
                if restart_button:
                    await restart_button.click()
                    await asyncio.sleep(1)  # Wait for restart
                    await self.parse_grid()  # Update grid state
                    return True, "Clicked restart button"
                
            elif "wait" in step_description.lower():
                # Wait for a specified time
                seconds = 1  # Default wait time
                # Try to extract wait time from description
                import re
                match = re.search(r'(\d+)\s*(?:second|sec)', step_description)
                if match:
                    seconds = int(match.group(1))
                await asyncio.sleep(seconds)
                return True, f"Waited for {seconds} seconds"
                
            else:
                # For any other action, just click a random cell
                if self.grid_cells:
                    random_cell = random.choice(self.grid_cells)
                    await random_cell.element.click()
                    return True, f"Default action: clicked random cell at ({random_cell.r}, {random_cell.c})"
            
            return False, "Could not execute step"
            
        except Exception as e:
            return False, f"Error executing step: {str(e)}"
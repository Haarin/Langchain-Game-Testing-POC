#!/usr/bin/env python3
"""
Quick setup script for Multi-Agent Game Tester
"""
import subprocess
import sys
import os

def run_command(command, description):
    """Run a command and handle errors"""
    print(f"🔄 {description}...")
    try:
        result = subprocess.run(command, shell=True, check=True, capture_output=True, text=True)
        print(f"✅ {description} completed")
        return True
    except subprocess.CalledProcessError as e:
        print(f"❌ {description} failed: {e.stderr}")
        return False

def main():
    print("🚀 Setting up Multi-Agent Game Tester")
    print("=" * 50)
    
    # Install Python dependencies
    if not run_command("pip install -r requirements.txt", "Installing Python dependencies"):
        sys.exit(1)
    
    # Install Playwright browsers
    if not run_command("playwright install chromium", "Installing Playwright browsers"):
        sys.exit(1)
    
    # Create artifacts directory
    os.makedirs("artifacts", exist_ok=True)
    os.makedirs("artifacts/screenshots", exist_ok=True)
    os.makedirs("artifacts/dom_snapshots", exist_ok=True)
    os.makedirs("artifacts/console_logs", exist_ok=True)
    os.makedirs("artifacts/network_logs", exist_ok=True)
    print("✅ Created artifacts directories")
    
    print("\n🎉 Setup complete!")
    print("\n🚀 To run the system:")
    print("   python main.py")
    print("\n📱 Then open your React frontend (should connect automatically)")
    print("\n🎬 For demo videos, edit main.py and change headless=False")

if __name__ == "__main__":
    main()
"""Configuration management for the Resume Customizer app."""

import os
from pathlib import Path
from dotenv import load_dotenv

# Load environment variables from .env file
load_dotenv()

# API Configuration
ANTHROPIC_API_KEY = os.getenv("ANTHROPIC_API_KEY")

# Application Configuration
OUTPUT_DIR = Path("customized_resumes")
OUTPUT_DIR.mkdir(exist_ok=True)

# Claude Model Configuration
CLAUDE_MODEL = "claude-sonnet-4-5-20250929"
MAX_TOKENS = 4096

def validate_config():
    """Validate that required configuration is present."""
    if not ANTHROPIC_API_KEY:
        raise ValueError(
            "ANTHROPIC_API_KEY not found in environment variables. "
            "Please create a .env file with your API key. "
            "See .env.example for reference."
        )
    return True

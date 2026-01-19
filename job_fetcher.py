"""Job description fetcher module for extracting job postings from URLs."""

import requests
from bs4 import BeautifulSoup
from typing import Optional


class JobFetcher:
    """Fetch and parse job descriptions from URLs."""

    def __init__(self, timeout: int = 10):
        """
        Initialize the JobFetcher.

        Args:
            timeout: Request timeout in seconds
        """
        self.timeout = timeout
        self.headers = {
            "User-Agent": (
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                "AppleWebKit/537.36 (KHTML, like Gecko) "
                "Chrome/91.0.4472.124 Safari/537.36"
            )
        }

    def fetch_job_description(self, url: str) -> str:
        """
        Fetch job description from a URL.

        Args:
            url: URL of the job posting

        Returns:
            Extracted job description text

        Raises:
            ValueError: If the URL is invalid or content cannot be fetched
        """
        if not url.startswith(("http://", "https://")):
            raise ValueError(
                f"Invalid URL format: {url}. URL must start with http:// or https://"
            )

        try:
            response = requests.get(
                url, headers=self.headers, timeout=self.timeout, allow_redirects=True
            )
            response.raise_for_status()

        except requests.exceptions.Timeout:
            raise ValueError(f"Request timed out while fetching: {url}")
        except requests.exceptions.RequestException as e:
            raise ValueError(f"Error fetching job description: {e}")

        return self._parse_html(response.text)

    def _parse_html(self, html_content: str) -> str:
        """
        Parse HTML content and extract meaningful text.

        Args:
            html_content: Raw HTML content

        Returns:
            Cleaned text content
        """
        soup = BeautifulSoup(html_content, "lxml")

        # Remove script and style elements
        for script in soup(["script", "style", "nav", "header", "footer"]):
            script.decompose()

        # Get text content
        text = soup.get_text(separator="\n")

        # Clean up the text
        lines = [line.strip() for line in text.splitlines() if line.strip()]
        cleaned_text = "\n".join(lines)

        if not cleaned_text:
            raise ValueError("No text content could be extracted from the URL")

        return cleaned_text

    def fetch_job_description_or_paste(self, url: Optional[str] = None) -> str:
        """
        Fetch job description from URL or prompt user to paste it.

        Args:
            url: Optional URL of the job posting

        Returns:
            Job description text
        """
        if url:
            try:
                return self.fetch_job_description(url)
            except ValueError as e:
                print(f"Error fetching from URL: {e}")
                print("Please paste the job description manually.")

        print("\nPaste the job description below (press Ctrl+D or Ctrl+Z when done):")
        print("-" * 70)

        lines = []
        try:
            while True:
                line = input()
                lines.append(line)
        except EOFError:
            pass

        job_description = "\n".join(lines).strip()

        if not job_description:
            raise ValueError("No job description provided")

        return job_description

#!/usr/bin/env python3
"""
Resume Customizer - AI-powered resume tailoring application.

This application takes your resume and a job description URL, then creates
a customized version of your resume that emphasizes relevant experience.
"""

import sys
import argparse
from pathlib import Path
from datetime import datetime
from resume_parser import ResumeParser
from job_fetcher import JobFetcher
from resume_customizer import ResumeCustomizer
import config


def print_header():
    """Print application header."""
    print("=" * 70)
    print("          RESUME CUSTOMIZER - AI-Powered Resume Tailoring")
    print("=" * 70)
    print()


def print_section(title: str):
    """Print a section header."""
    print(f"\n{title}")
    print("-" * 70)


def save_customized_resume(
    customized_resume: str, original_file: str, job_title: str = ""
) -> Path:
    """
    Save the customized resume to a file.

    Args:
        customized_resume: The customized resume text
        original_file: Original resume filename
        job_title: Optional job title for naming

    Returns:
        Path to the saved file
    """
    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    original_name = Path(original_file).stem

    if job_title:
        # Clean job title for filename
        clean_title = "".join(
            c if c.isalnum() or c in (" ", "-") else "" for c in job_title
        )
        clean_title = "_".join(clean_title.split())[:50]
        filename = f"{original_name}_customized_{clean_title}_{timestamp}.txt"
    else:
        filename = f"{original_name}_customized_{timestamp}.txt"

    output_path = config.OUTPUT_DIR / filename

    with open(output_path, "w", encoding="utf-8") as f:
        f.write(customized_resume)

    return output_path


def main():
    """Main application entry point."""
    parser = argparse.ArgumentParser(
        description="Customize your resume for specific job applications using AI.",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="""
Examples:
  %(prog)s resume.pdf --url https://example.com/job-posting
  %(prog)s resume.docx --url https://example.com/job --cover-letter
  %(prog)s resume.txt --interactive
        """,
    )

    parser.add_argument(
        "resume_file", help="Path to your resume file (PDF, DOCX, or TXT)"
    )

    parser.add_argument(
        "--url", "-u", help="URL of the job description", default=None
    )

    parser.add_argument(
        "--interactive",
        "-i",
        action="store_true",
        help="Interactive mode: prompts for all inputs",
    )

    parser.add_argument(
        "--cover-letter",
        "-c",
        action="store_true",
        help="Also generate a customized cover letter",
    )

    parser.add_argument(
        "--company", help="Company name (for cover letter)", default=""
    )

    parser.add_argument(
        "--job-title", help="Job title (for file naming)", default=""
    )

    args = parser.parse_args()

    # Validate resume file exists
    if not Path(args.resume_file).exists():
        print(f"Error: Resume file not found: {args.resume_file}")
        sys.exit(1)

    # Print header
    if args.interactive or sys.stdout.isatty():
        print_header()

    try:
        # Step 1: Parse the resume
        print_section("Step 1: Parsing your resume...")
        print(f"Reading resume from: {args.resume_file}")

        resume_parser = ResumeParser()
        original_resume = resume_parser.parse_file(args.resume_file)

        print(f"✓ Successfully parsed resume ({len(original_resume)} characters)")

        # Step 2: Fetch job description
        print_section("Step 2: Fetching job description...")

        job_url = args.url

        if args.interactive and not job_url:
            print("Enter the job description URL (or press Enter to paste manually):")
            job_url = input("> ").strip() or None

        job_fetcher = JobFetcher()

        if job_url:
            print(f"Fetching from: {job_url}")
            job_description = job_fetcher.fetch_job_description(job_url)
        else:
            job_description = job_fetcher.fetch_job_description_or_paste(None)

        print(f"✓ Job description loaded ({len(job_description)} characters)")

        # Step 3: Customize the resume
        print_section("Step 3: Customizing your resume with AI...")
        print("This may take a moment...")

        customizer = ResumeCustomizer()
        result = customizer.customize_resume(original_resume, job_description)

        customized_resume = result["customized_resume"]
        summary = result["summary"]

        print("✓ Resume customization complete!")

        # Step 4: Save the customized resume
        print_section("Step 4: Saving customized resume...")

        output_path = save_customized_resume(
            customized_resume, args.resume_file, args.job_title
        )

        print(f"✓ Customized resume saved to: {output_path}")

        # Display summary
        print_section("Customization Summary")
        print(summary)

        # Step 5: Generate cover letter if requested
        if args.cover_letter:
            print_section("Step 5: Generating cover letter...")
            print("This may take a moment...")

            cover_letter = customizer.generate_cover_letter(
                customized_resume, job_description, args.company
            )

            # Save cover letter
            cover_letter_path = output_path.with_name(
                output_path.stem + "_cover_letter.txt"
            )

            with open(cover_letter_path, "w", encoding="utf-8") as f:
                f.write(cover_letter)

            print(f"✓ Cover letter saved to: {cover_letter_path}")

        # Success message
        print_section("✨ All done!")
        print("\nYour customized application materials are ready.")
        print(f"\nOutput directory: {config.OUTPUT_DIR}")
        print("\nNext steps:")
        print("1. Review the customized resume carefully")
        print("2. Make any personal adjustments needed")
        print("3. Convert to your preferred format (PDF, DOCX, etc.)")
        print("4. Submit your application!")
        print("\nGood luck with your application! 🎯")

    except KeyboardInterrupt:
        print("\n\nOperation cancelled by user.")
        sys.exit(0)
    except Exception as e:
        print(f"\n❌ Error: {e}")
        sys.exit(1)


if __name__ == "__main__":
    main()

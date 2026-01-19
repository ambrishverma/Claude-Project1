"""AI-powered resume customizer using Claude API."""

from anthropic import Anthropic
from typing import Dict
import config


class ResumeCustomizer:
    """Customize resumes based on job descriptions using AI."""

    def __init__(self):
        """Initialize the ResumeCustomizer with Claude API client."""
        config.validate_config()
        self.client = Anthropic(api_key=config.ANTHROPIC_API_KEY)
        self.model = config.CLAUDE_MODEL

    def customize_resume(
        self, original_resume: str, job_description: str
    ) -> Dict[str, str]:
        """
        Customize a resume based on a job description.

        Args:
            original_resume: The original resume text
            job_description: The job description text

        Returns:
            Dictionary containing:
                - customized_resume: The tailored resume
                - summary: Brief summary of changes made
        """
        prompt = self._build_customization_prompt(original_resume, job_description)

        try:
            message = self.client.messages.create(
                model=self.model,
                max_tokens=config.MAX_TOKENS,
                messages=[{"role": "user", "content": prompt}],
            )

            response_text = message.content[0].text

            # Parse the response
            return self._parse_response(response_text)

        except Exception as e:
            raise RuntimeError(f"Error calling Claude API: {e}")

    def _build_customization_prompt(
        self, original_resume: str, job_description: str
    ) -> str:
        """Build the prompt for Claude to customize the resume."""
        return f"""You are an expert resume writer and career coach. Your task is to customize a resume to better match a specific job description while maintaining truthfulness and authenticity.

ORIGINAL RESUME:
{original_resume}

JOB DESCRIPTION:
{job_description}

Please customize the resume following these guidelines:

1. MAINTAIN TRUTHFULNESS: Never fabricate experience, skills, or qualifications. Only emphasize and reorganize existing content.

2. EMPHASIZE RELEVANT EXPERIENCE: Highlight experiences, skills, and achievements that directly relate to the job requirements.

3. KEYWORD OPTIMIZATION: Incorporate relevant keywords from the job description naturally into the resume where applicable.

4. RESTRUCTURE FOR IMPACT: Reorder sections or bullet points to showcase the most relevant qualifications first.

5. QUANTIFY ACHIEVEMENTS: Where possible, emphasize quantifiable results that align with the job's focus.

6. TAILOR LANGUAGE: Use terminology and language that matches the job description's industry and role.

7. SKILLS SECTION: Prioritize skills mentioned in the job description if they exist in the original resume.

Please provide your response in the following format:

CUSTOMIZED RESUME:
[Your customized resume here]

---SUMMARY---
[A brief 2-3 sentence summary of the key changes you made and why they improve the resume for this specific job]
"""

    def _parse_response(self, response_text: str) -> Dict[str, str]:
        """Parse the Claude API response into structured data."""
        # Split on the summary separator
        if "---SUMMARY---" in response_text:
            parts = response_text.split("---SUMMARY---")
            customized_resume = parts[0].strip()
            summary = parts[1].strip() if len(parts) > 1 else ""

            # Remove the "CUSTOMIZED RESUME:" prefix if present
            if customized_resume.startswith("CUSTOMIZED RESUME:"):
                customized_resume = customized_resume.replace(
                    "CUSTOMIZED RESUME:", "", 1
                ).strip()

        else:
            # Fallback if format isn't followed
            customized_resume = response_text
            summary = "Resume customized based on job description."

        return {"customized_resume": customized_resume, "summary": summary}

    def generate_cover_letter(
        self, resume: str, job_description: str, company_name: str = ""
    ) -> str:
        """
        Generate a customized cover letter (bonus feature).

        Args:
            resume: The resume text
            job_description: The job description text
            company_name: Optional company name

        Returns:
            Generated cover letter text
        """
        company_ref = f" at {company_name}" if company_name else ""

        prompt = f"""Based on the following resume and job description, write a professional and compelling cover letter for the position{company_ref}.

RESUME:
{resume}

JOB DESCRIPTION:
{job_description}

Write a cover letter that:
1. Opens with a strong hook that shows enthusiasm and alignment with the role
2. Highlights 2-3 most relevant experiences or achievements
3. Explains why the candidate is a strong fit for this specific position
4. Shows knowledge of what the role requires
5. Closes with a call to action
6. Is concise (3-4 paragraphs, not too lengthy)
7. Uses a professional but personable tone

Include [Your Name], [Your Email], and [Your Phone] as placeholders for contact information.
"""

        try:
            message = self.client.messages.create(
                model=self.model,
                max_tokens=config.MAX_TOKENS,
                messages=[{"role": "user", "content": prompt}],
            )

            return message.content[0].text.strip()

        except Exception as e:
            raise RuntimeError(f"Error generating cover letter: {e}")

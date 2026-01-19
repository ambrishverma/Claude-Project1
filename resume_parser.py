"""Resume parser module for reading various resume file formats."""

from pathlib import Path
from typing import Optional
import PyPDF2
from docx import Document


class ResumeParser:
    """Parse resume files in various formats (PDF, DOCX, TXT)."""

    @staticmethod
    def parse_file(file_path: str) -> str:
        """
        Parse a resume file and extract text content.

        Args:
            file_path: Path to the resume file

        Returns:
            Extracted text content from the resume

        Raises:
            FileNotFoundError: If the file doesn't exist
            ValueError: If the file format is not supported
        """
        path = Path(file_path)

        if not path.exists():
            raise FileNotFoundError(f"Resume file not found: {file_path}")

        suffix = path.suffix.lower()

        if suffix == ".pdf":
            return ResumeParser._parse_pdf(path)
        elif suffix == ".docx":
            return ResumeParser._parse_docx(path)
        elif suffix == ".txt":
            return ResumeParser._parse_txt(path)
        else:
            raise ValueError(
                f"Unsupported file format: {suffix}. "
                "Supported formats: .pdf, .docx, .txt"
            )

    @staticmethod
    def _parse_pdf(file_path: Path) -> str:
        """Extract text from a PDF file."""
        text = []

        try:
            with open(file_path, "rb") as file:
                pdf_reader = PyPDF2.PdfReader(file)

                for page in pdf_reader.pages:
                    page_text = page.extract_text()
                    if page_text:
                        text.append(page_text)

        except Exception as e:
            raise ValueError(f"Error parsing PDF file: {e}")

        if not text:
            raise ValueError("No text could be extracted from the PDF file")

        return "\n\n".join(text)

    @staticmethod
    def _parse_docx(file_path: Path) -> str:
        """Extract text from a DOCX file."""
        try:
            doc = Document(file_path)
            paragraphs = [para.text for para in doc.paragraphs if para.text.strip()]

            if not paragraphs:
                raise ValueError("No text could be extracted from the DOCX file")

            return "\n\n".join(paragraphs)

        except Exception as e:
            raise ValueError(f"Error parsing DOCX file: {e}")

    @staticmethod
    def _parse_txt(file_path: Path) -> str:
        """Extract text from a TXT file."""
        try:
            with open(file_path, "r", encoding="utf-8") as file:
                content = file.read().strip()

            if not content:
                raise ValueError("The text file is empty")

            return content

        except UnicodeDecodeError:
            # Try with a different encoding
            try:
                with open(file_path, "r", encoding="latin-1") as file:
                    return file.read().strip()
            except Exception as e:
                raise ValueError(f"Error reading text file: {e}")
        except Exception as e:
            raise ValueError(f"Error parsing text file: {e}")

# Resume Customizer

An AI-powered application that customizes your resume for specific job applications using Claude API. The app analyzes job descriptions and tailors your resume to emphasize relevant experience and skills while maintaining truthfulness.

## Features

- **Multiple Format Support**: Parse resumes in PDF, DOCX, or TXT format
- **Smart Job Description Fetching**: Automatically fetch and parse job descriptions from URLs
- **AI-Powered Customization**: Uses Claude API to intelligently tailor your resume
- **Keyword Optimization**: Naturally incorporates relevant keywords from job descriptions
- **Experience Highlighting**: Emphasizes your most relevant qualifications
- **Cover Letter Generation**: Optionally generate customized cover letters (bonus feature)
- **Batch Processing**: Easily customize your resume for multiple job applications

## Prerequisites

- Python 3.8 or higher
- Anthropic API key (get one at https://console.anthropic.com/)

## Installation

1. Clone this repository:
```bash
git clone <repository-url>
cd Claude-Project1
```

2. Create a virtual environment (recommended):
```bash
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
```

3. Install dependencies:
```bash
pip install -r requirements.txt
```

4. Set up your API key:
```bash
cp .env.example .env
```

Edit `.env` and add your Anthropic API key:
```
ANTHROPIC_API_KEY=your_api_key_here
```

## Usage

### Basic Usage

Customize your resume with a job description URL:

```bash
python main.py your_resume.pdf --url https://example.com/job-posting
```

### Interactive Mode

Use interactive mode for step-by-step guidance:

```bash
python main.py your_resume.pdf --interactive
```

### Generate Cover Letter

Create a customized cover letter along with your resume:

```bash
python main.py your_resume.pdf --url https://example.com/job --cover-letter --company "Company Name"
```

### Full Example

```bash
python main.py resume.pdf \
  --url https://example.com/senior-software-engineer \
  --job-title "Senior Software Engineer" \
  --cover-letter \
  --company "Tech Corp"
```

## Command-Line Options

| Option | Short | Description |
|--------|-------|-------------|
| `resume_file` | - | Path to your resume (PDF, DOCX, or TXT) - **required** |
| `--url` | `-u` | URL of the job description |
| `--interactive` | `-i` | Interactive mode with prompts |
| `--cover-letter` | `-c` | Generate a customized cover letter |
| `--company` | - | Company name (used in cover letter) |
| `--job-title` | - | Job title (used for file naming) |

## How It Works

1. **Resume Parsing**: The app extracts text from your resume file (PDF, DOCX, or TXT)

2. **Job Description Fetching**: Retrieves the job description from the provided URL or allows manual input

3. **AI Customization**: Claude analyzes both documents and:
   - Emphasizes relevant experience and skills
   - Incorporates keywords from the job description
   - Restructures content for maximum impact
   - Maintains complete truthfulness (no fabrication)

4. **Output Generation**: Saves the customized resume as a text file with timestamp

5. **Optional Cover Letter**: Generates a personalized cover letter if requested

## Output

Customized resumes are saved in the `customized_resumes/` directory with filenames like:

```
resume_customized_Senior_Software_Engineer_20260119_143022.txt
```

## Example Workflow

```bash
# 1. Place your resume in the project directory
cp ~/Documents/my_resume.pdf .

# 2. Run the customizer with a job posting URL
python main.py my_resume.pdf --url https://company.com/jobs/123

# 3. Review the customized resume
cat customized_resumes/my_resume_customized_*.txt

# 4. Make any final personal touches
# 5. Convert to PDF and apply!
```

## Tips for Best Results

1. **Use Clear Resume Format**: Well-structured resumes produce better results
2. **Provide Full Job URLs**: Complete job posting URLs give more context
3. **Review Output**: Always review and personalize the customized resume
4. **Keep Original**: The app never modifies your original resume
5. **Multiple Applications**: Run the tool for each job you apply to

## File Structure

```
Claude-Project1/
├── main.py                 # Main application entry point
├── resume_parser.py        # Resume file parsing logic
├── job_fetcher.py         # Job description fetching
├── resume_customizer.py   # AI customization engine
├── config.py              # Configuration management
├── requirements.txt       # Python dependencies
├── .env.example          # Example environment variables
├── .gitignore            # Git ignore rules
├── README.md             # This file
└── customized_resumes/   # Output directory (created automatically)
```

## Privacy & Security

- Your resume and job descriptions are sent to Anthropic's Claude API for processing
- API keys should be kept secure and never committed to version control
- Customized resumes are stored locally on your machine
- No data is stored or logged by this application

## Troubleshooting

### API Key Error
```
Error: ANTHROPIC_API_KEY not found in environment variables
```
**Solution**: Make sure you've created a `.env` file with your API key

### File Not Found
```
Error: Resume file not found: resume.pdf
```
**Solution**: Check the file path and ensure the file exists

### URL Fetch Failed
```
Error fetching job description: [error details]
```
**Solution**: Try copying and pasting the job description manually (the app will prompt you)

### Unsupported Format
```
Error: Unsupported file format: .doc
```
**Solution**: Convert your resume to PDF, DOCX, or TXT format

## Contributing

Contributions are welcome! Please feel free to submit pull requests or open issues for bugs and feature requests.

## License

This project is provided as-is for personal use.

## Acknowledgments

- Built with [Anthropic's Claude API](https://www.anthropic.com/)
- Uses BeautifulSoup for web scraping
- PDF parsing with PyPDF2
- DOCX parsing with python-docx

## Disclaimer

This tool is designed to help you present your existing qualifications in the best light for specific job applications. It does not and will not fabricate experience, skills, or qualifications. Always review customized resumes carefully before submitting them.

---

**Good luck with your job applications!** 🎯

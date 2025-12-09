#!/usr/bin/env python3
"""
Main script to run the curriculum scraper.
"""
import sys
import logging
from pathlib import Path
from nsc_tutor.scrapers.curriculum_scraper import CurriculumScraper

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s',
    handlers=[
        logging.StreamHandler(),
        logging.FileHandler('scraper.log')
    ]
)

def main():
    """Run the curriculum scraper."""
    try:
        # Initialize scraper
        output_dir = Path("data/scraped")
        output_dir.mkdir(parents=True, exist_ok=True)
        
        logger = logging.getLogger(__name__)
        logger.info("Starting curriculum scraper...")
        
        # Create and run scraper
        scraper = CurriculumScraper(output_dir=str(output_dir))
        results = scraper.run(max_pages_per_subject=10)  # Reduced for testing
        
        logger.info("\nScraping completed successfully!")
        logger.info("Summary of scraped content:")
        for subject, count in results.items():
            logger.info(f"- {subject}: {count} pages")
            
    except KeyboardInterrupt:
        logger.warning("Scraping interrupted by user")
        sys.exit(1)
    except Exception as e:
        logger.error(f"Error: {str(e)}", exc_info=True)
        sys.exit(1)

if __name__ == "__main__":
    main()

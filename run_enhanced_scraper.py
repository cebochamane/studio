#!/usr/bin/env python3
"""
Enhanced curriculum scraper runner script.

This script runs the enhanced curriculum scraper with improved PDF handling,
better content extraction, and more comprehensive subject coverage.
"""

import os
import sys
import logging
from pathlib import Path
from loguru import logger
from nsc_tutor.scrapers.curriculum_scraper import CurriculumScraper

def setup_logging():
    """Configure logging for the scraper."""
    log_dir = Path("data/logs")
    log_dir.mkdir(parents=True, exist_ok=True)
    
    # Remove default logger
    logger.remove()
    
    # Add file logger
    logger.add(
        log_dir / "enhanced_scraper.log",
        rotation="10 MB",
        retention="30 days",
        level="INFO",
        format="{time:YYYY-MM-DD HH:mm:ss} | {level: <8} | {message}"
    )
    
    # Add console logger
    logger.add(
        sys.stderr,
        level="INFO",
        format="<green>{time:YYYY-MM-DD HH:mm:ss}</green> | <level>{level: <8}</level> | <level>{message}</level>"
    )

def main():
    """Run the enhanced curriculum scraper."""
    # Setup output directory
    output_dir = Path("data/scraped_enhanced")
    output_dir.mkdir(parents=True, exist_ok=True)
    
    # Initialize the scraper
    scraper = CurriculumScraper(output_dir=str(output_dir))
    
    # Scrape each subject
    subjects = ["mathematics", "physical_sciences", "accounting", "life_sciences", "information_technology"]
    
    for subject in subjects:
        try:
            logger.info(f"Starting to scrape {subject}...")
            
            # Scrape with more depth and pages for better coverage
            results = scraper.scrape_subject(subject, max_pages=50)
            
            logger.info(f"Completed scraping {subject}. Found {len(results)} items.")
            
            # Save progress after each subject
            progress = {
                'completed_subjects': subjects[:subjects.index(subject) + 1],
                'total_items_scraped': len(scraper.visited_urls)
            }
            
            with open(output_dir / "scraping_progress.json", 'w') as f:
                import json
                json.dump(progress, f, indent=2)
                
        except Exception as e:
            logger.error(f"Error scraping {subject}: {str(e)}")
            logger.exception("Scraping error:")
    
    # Generate a summary of the scraping results
    summary = {
        'total_subjects_scraped': len(subjects),
        'total_items_scraped': len(scraper.visited_urls),
        'subjects': {},
        'scraping_time': str(scraper.last_request_time - scraper.start_time) if hasattr(scraper, 'start_time') else None
    }
    
    # Count items per subject
    for subject in subjects:
        subject_dir = output_dir / subject
        if subject_dir.exists():
            summary['subjects'][subject] = len(list(subject_dir.glob('*.json')))
    
    # Save summary
    with open(output_dir / "scraping_summary.json", 'w') as f:
        import json
        json.dump(summary, f, indent=2)
    
    logger.info("Scraping completed successfully!")
    logger.info(f"Scraped {len(scraper.visited_urls)} items in total.")
    logger.info(f"Results saved to: {output_dir}")

if __name__ == "__main__":
    setup_logging()
    logger.info("Starting enhanced curriculum scraper...")
    main()

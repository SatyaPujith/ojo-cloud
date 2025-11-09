"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || function (mod) {
    if (mod && mod.__esModule) return mod;
    var result = {};
    if (mod != null) for (var k in mod) if (k !== "default" && Object.prototype.hasOwnProperty.call(mod, k)) __createBinding(result, mod, k);
    __setModuleDefault(result, mod);
    return result;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ContentExtractor = void 0;
const cheerio = __importStar(require("cheerio"));
const web_scraping_types_1 = require("./web-scraping-types");
/**
 * ContentExtractor for structured data extraction from HTML
 * Implements HTML parsing with Cheerio, selectors for common profile data patterns,
 * and content relevance scoring and validation
 */
class ContentExtractor {
    constructor() {
        // Define common selectors for profile data patterns
        this.commonSelectors = {
            name: [
                { selector: 'h1', required: false },
                { selector: '.name', required: false },
                { selector: '[data-testid="name"]', required: false },
                { selector: '.profile-name', required: false },
                { selector: '.user-name', required: false },
                { selector: 'title', required: false }
            ],
            title: [
                { selector: '.title', required: false },
                { selector: '.job-title', required: false },
                { selector: '.position', required: false },
                { selector: '[data-testid="title"]', required: false },
                { selector: '.headline', required: false },
                { selector: 'h2', required: false }
            ],
            company: [
                { selector: '.company', required: false },
                { selector: '.organization', required: false },
                { selector: '[data-testid="company"]', required: false },
                { selector: '.workplace', required: false },
                { selector: '.employer', required: false }
            ],
            location: [
                { selector: '.location', required: false },
                { selector: '.address', required: false },
                { selector: '[data-testid="location"]', required: false },
                { selector: '.geo', required: false },
                { selector: '.city', required: false }
            ],
            bio: [
                { selector: '.bio', required: false },
                { selector: '.description', required: false },
                { selector: '.about', required: false },
                { selector: '[data-testid="bio"]', required: false },
                { selector: '.summary', required: false },
                { selector: '.profile-description', required: false }
            ],
            image: [
                { selector: '.profile-image img', attribute: 'src', required: false },
                { selector: '.avatar img', attribute: 'src', required: false },
                { selector: '[data-testid="profile-image"] img', attribute: 'src', required: false },
                { selector: '.user-photo img', attribute: 'src', required: false },
                { selector: '.profile-photo img', attribute: 'src', required: false }
            ],
            skills: [
                { selector: '.skills', required: false },
                { selector: '.skill-list', required: false },
                { selector: '[data-testid="skills"]', required: false },
                { selector: '.technologies', required: false },
                { selector: '.expertise', required: false }
            ],
            links: [
                { selector: 'a[href]', attribute: 'href', required: false },
                { selector: '.social-links a', attribute: 'href', required: false },
                { selector: '.external-links a', attribute: 'href', required: false }
            ]
        };
    }
    /**
     * Extract structured content from HTML using job configuration
     */
    async extractContent(html, job) {
        try {
            const $ = cheerio.load(html);
            // Basic extraction
            const basicContent = this.extractBasicContent($, job.url);
            // Extract using job-specific selectors
            const selectorResults = this.extractWithSelectors($, job.targetSelectors);
            // Extract using common profile patterns
            const profileData = this.extractProfileData($, job.url);
            // Calculate relevance score
            const relevanceScore = this.calculateRelevanceScore(basicContent, profileData, job);
            // Validate content quality
            this.validateContent(basicContent, job);
            const extractedContent = {
                url: job.url,
                title: basicContent.title,
                text: basicContent.text,
                images: basicContent.images,
                links: basicContent.links,
                metadata: {
                    ...basicContent.metadata,
                    profile: profileData,
                    wordCount: basicContent.text.split(/\s+/).length,
                    imageCount: basicContent.images.length,
                    linkCount: basicContent.links.length
                },
                relevanceScore,
                extractedAt: new Date(),
                selectors: selectorResults
            };
            return extractedContent;
        }
        catch (error) {
            throw new web_scraping_types_1.ScrapingError(web_scraping_types_1.ScrapingErrorType.PARSING_ERROR, `Failed to parse HTML content: ${error instanceof Error ? error.message : 'Unknown error'}`, false, job.url);
        }
    }
    /**
     * Extract basic content (title, text, images, links, metadata)
     */
    extractBasicContent($, url) {
        // Extract title
        const title = $('title').first().text().trim() ||
            $('h1').first().text().trim() ||
            undefined;
        // Extract main text content
        const textElements = $('p, div, span, h1, h2, h3, h4, h5, h6')
            .not('script, style, nav, footer, header, aside')
            .map((_, el) => $(el).text().trim())
            .get()
            .filter(text => text.length > 10); // Filter out very short text
        const text = textElements.join(' ').replace(/\s+/g, ' ').trim();
        // Extract images
        const images = [];
        $('img[src]').each((_, el) => {
            const src = $(el).attr('src');
            if (src) {
                try {
                    const imageUrl = new URL(src, url).href;
                    images.push(imageUrl);
                }
                catch (error) {
                    // Skip invalid URLs
                }
            }
        });
        // Extract links
        const links = [];
        $('a[href]').each((_, el) => {
            const href = $(el).attr('href');
            if (href && !href.startsWith('#') && !href.startsWith('javascript:')) {
                try {
                    const linkUrl = new URL(href, url).href;
                    links.push(linkUrl);
                }
                catch (error) {
                    // Skip invalid URLs
                }
            }
        });
        // Extract metadata
        const metadata = {};
        // Meta tags
        $('meta[name], meta[property]').each((_, el) => {
            const name = $(el).attr('name') || $(el).attr('property');
            const content = $(el).attr('content');
            if (name && content) {
                metadata[name] = content;
            }
        });
        // JSON-LD structured data
        $('script[type="application/ld+json"]').each((_, el) => {
            try {
                const jsonData = JSON.parse($(el).html() || '');
                metadata.jsonLd = metadata.jsonLd || [];
                metadata.jsonLd.push(jsonData);
            }
            catch (error) {
                // Skip invalid JSON-LD
            }
        });
        return { title, text, images, links, metadata };
    }
    /**
     * Extract content using specific selectors from the job
     */
    extractWithSelectors($, selectors) {
        const results = {};
        selectors.forEach((selector, index) => {
            try {
                const elements = $(selector.selector);
                if (elements.length === 0 && selector.required) {
                    throw new web_scraping_types_1.ScrapingError(web_scraping_types_1.ScrapingErrorType.CONTENT_NOT_FOUND, `Required selector not found: ${selector.selector}`, false);
                }
                const values = [];
                elements.each((_, el) => {
                    let value;
                    if (selector.attribute) {
                        value = $(el).attr(selector.attribute) || '';
                    }
                    else {
                        value = $(el).text().trim();
                    }
                    if (value) {
                        values.push(value);
                    }
                });
                results[`selector_${index}`] = values.length === 1 ? values[0] : values;
            }
            catch (error) {
                if (selector.required) {
                    throw error;
                }
                // Skip optional selectors that fail
            }
        });
        return results;
    }
    /**
     * Extract common profile data patterns
     */
    extractProfileData($, url) {
        const profileData = {};
        Object.entries(this.commonSelectors).forEach(([field, selectors]) => {
            const values = [];
            selectors.forEach(selector => {
                const elements = $(selector.selector);
                elements.each((_, el) => {
                    let value;
                    if (selector.attribute) {
                        value = $(el).attr(selector.attribute) || '';
                        // Convert relative URLs to absolute
                        if (selector.attribute === 'src' || selector.attribute === 'href') {
                            try {
                                value = new URL(value, url).href;
                            }
                            catch (error) {
                                // Keep original value if URL conversion fails
                            }
                        }
                    }
                    else {
                        value = $(el).text().trim();
                    }
                    if (value && !values.includes(value)) {
                        values.push(value);
                    }
                });
            });
            if (values.length > 0) {
                profileData[field] = values.length === 1 ? values[0] : values;
            }
        });
        return profileData;
    }
    /**
     * Calculate relevance score based on content quality and profile completeness
     */
    calculateRelevanceScore(basicContent, profileData, job) {
        let score = 0;
        let maxScore = 0;
        // Text content quality (0-0.3)
        maxScore += 0.3;
        const wordCount = basicContent.text.split(/\s+/).length;
        if (wordCount > 100)
            score += 0.3;
        else if (wordCount > 50)
            score += 0.2;
        else if (wordCount > 20)
            score += 0.1;
        // Profile data completeness (0-0.4)
        maxScore += 0.4;
        const profileFields = ['name', 'title', 'company', 'bio'];
        const foundFields = profileFields.filter(field => profileData[field]);
        score += (foundFields.length / profileFields.length) * 0.4;
        // Metadata richness (0-0.2)
        maxScore += 0.2;
        const metadataCount = Object.keys(basicContent.metadata).length;
        if (metadataCount > 10)
            score += 0.2;
        else if (metadataCount > 5)
            score += 0.15;
        else if (metadataCount > 2)
            score += 0.1;
        // Target selector success (0-0.1)
        maxScore += 0.1;
        const requiredSelectors = job.targetSelectors.filter(s => s.required);
        if (requiredSelectors.length === 0) {
            score += 0.1; // No required selectors, full score
        }
        else {
            // This would need to be calculated based on selector results
            score += 0.05; // Partial score for now
        }
        return Math.min(score / maxScore, 1);
    }
    /**
     * Validate content quality and throw errors for poor content
     */
    validateContent(basicContent, job) {
        // Check minimum text content
        const wordCount = basicContent.text.split(/\s+/).length;
        if (wordCount < 10) {
            throw new web_scraping_types_1.ScrapingError(web_scraping_types_1.ScrapingErrorType.CONTENT_NOT_FOUND, `Insufficient text content found (${wordCount} words)`, false, job.url);
        }
        // Check for error pages
        const errorIndicators = [
            '404 not found',
            'page not found',
            'access denied',
            'forbidden',
            'error occurred',
            'something went wrong'
        ];
        const lowerText = basicContent.text.toLowerCase();
        for (const indicator of errorIndicators) {
            if (lowerText.includes(indicator)) {
                throw new web_scraping_types_1.ScrapingError(web_scraping_types_1.ScrapingErrorType.CONTENT_NOT_FOUND, `Error page detected: ${indicator}`, false, job.url);
            }
        }
        // Check for empty or placeholder content
        if (basicContent.text.trim().length === 0) {
            throw new web_scraping_types_1.ScrapingError(web_scraping_types_1.ScrapingErrorType.CONTENT_NOT_FOUND, 'No meaningful text content found', false, job.url);
        }
    }
    /**
     * Extract specific data type using optimized selectors
     */
    extractSpecificData($, dataType, url) {
        const selectors = this.commonSelectors[dataType];
        if (!selectors) {
            return null;
        }
        const values = [];
        selectors.forEach(selector => {
            const elements = $(selector.selector);
            elements.each((_, el) => {
                let value;
                if (selector.attribute) {
                    value = $(el).attr(selector.attribute) || '';
                    // Convert relative URLs to absolute
                    if (selector.attribute === 'src' || selector.attribute === 'href') {
                        try {
                            value = new URL(value, url).href;
                        }
                        catch (error) {
                            // Keep original value if URL conversion fails
                        }
                    }
                }
                else {
                    value = $(el).text().trim();
                }
                if (value && !values.includes(value)) {
                    values.push(value);
                }
            });
        });
        return values.length === 1 ? values[0] : values.length > 1 ? values : null;
    }
    /**
     * Add custom selectors for specific platforms
     */
    addCustomSelectors(dataType, selectors) {
        if (!this.commonSelectors[dataType]) {
            this.commonSelectors[dataType] = [];
        }
        this.commonSelectors[dataType].push(...selectors);
    }
    /**
     * Get all available selector types
     */
    getAvailableDataTypes() {
        return Object.keys(this.commonSelectors);
    }
    /**
     * Clean and normalize extracted text
     */
    static cleanText(text) {
        return text
            .replace(/\s+/g, ' ') // Normalize whitespace
            .replace(/[\r\n\t]/g, ' ') // Remove line breaks and tabs
            .replace(/[^\w\s\-.,!?()]/g, '') // Remove special characters except basic punctuation
            .trim();
    }
    /**
     * Validate URL format
     */
    static isValidUrl(url) {
        try {
            new URL(url);
            return true;
        }
        catch {
            return false;
        }
    }
    /**
     * Extract email addresses from text
     */
    static extractEmails(text) {
        const emailRegex = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g;
        return text.match(emailRegex) || [];
    }
    /**
     * Extract phone numbers from text
     */
    static extractPhoneNumbers(text) {
        const phoneRegex = /(\+?\d{1,4}[-.\s]?)?\(?\d{1,4}\)?[-.\s]?\d{1,4}[-.\s]?\d{1,9}/g;
        return text.match(phoneRegex) || [];
    }
}
exports.ContentExtractor = ContentExtractor;

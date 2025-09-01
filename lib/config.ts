/**
 * Configuration for default job sources
 * These will be used when no specific sources are provided
 */

export const DEFAULT_CONFIG = {
  // Default Greenhouse job boards to search
  greenhouseBoards: [
    'notion',
    'databricks',
    'stripe', 
    'figma',
    'vercel',
    'airbnb',
    'airtable',
    'coinbase',
    'buffer',
    'zapier'
  ],
  
  // Default Lever sites to search
  leverSites: [
    'netflix',
    'discord',
    'slack',
    'atlassian',
    'github',
    'canva', 
    'intercom',
    'shopify',
    'segment',
    'mozilla'
  ],
  
  // API request timeout in milliseconds
  requestTimeout: 10000,
  
  // User agent string for API requests
  userAgent: 'Remote Job Hunter/1.0 (professional job search tool)',
  
  // Filter settings
  filters: {
    // Skip jobs that don't have one of these remote policies
    remotePolicy: ['remote', 'hybrid'],
    
    // Maximum age of jobs to include (in days, 0 = no limit)
    maxAge: 30,
    
    // Minimum salary to include (0 = no limit)
    minSalary: 0,
  }
};

/**
 * Get configuration with environment variable overrides
 */
export function getConfig() {
  return {
    ...DEFAULT_CONFIG,
    greenhouseBoards: process.env.DEFAULT_GREENHOUSE_BOARDS?.split(',') || DEFAULT_CONFIG.greenhouseBoards,
    leverSites: process.env.DEFAULT_LEVER_SITES?.split(',') || DEFAULT_CONFIG.leverSites,
    requestTimeout: Number(process.env.REQUEST_TIMEOUT) || DEFAULT_CONFIG.requestTimeout,
  };
}

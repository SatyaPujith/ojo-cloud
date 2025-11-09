// Simple test to verify error handler functionality
const { ScrapingErrorHandler } = require('./lib/scraping-error-handler');
const { ScrapingError, ScrapingErrorType } = require('./lib/web-scraping-types');

async function testErrorHandler() {
  console.log('Testing ScrapingErrorHandler...');
  
  const errorHandler = new ScrapingErrorHandler();
  
  // Test 1: Analyze response for CAPTCHA
  console.log('\n1. Testing CAPTCHA detection:');
  const captchaHtml = '<html><body><div>Please complete the CAPTCHA to continue</div></body></html>';
  const captchaError = errorHandler.analyzeResponse(captchaHtml, 'https://example.com');
  console.log('CAPTCHA detected:', captchaError ? captchaError.type : 'None');
  
  // Test 2: Analyze response for Cloudflare
  console.log('\n2. Testing Cloudflare detection:');
  const cloudflareHtml = '<html><body><div>Checking your browser before accessing</div></body></html>';
  const cloudflareError = errorHandler.analyzeResponse(cloudflareHtml, 'https://example.com');
  console.log('Cloudflare detected:', cloudflareError ? cloudflareError.type : 'None');
  
  // Test 3: Handle error with recovery
  console.log('\n3. Testing error handling:');
  const testError = ScrapingError.withRecovery(
    ScrapingErrorType.CAPTCHA_DETECTED,
    'CAPTCHA detected',
    'https://example.com'
  );
  
  const result = await errorHandler.handleError(testError);
  console.log('Recovery result:', {
    success: result.success,
    action: result.action,
    hasData: !!result.data
  });
  
  console.log('\nAll tests completed successfully!');
}

testErrorHandler().catch(console.error);
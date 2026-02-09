/**
 * Test script for SecurityWatch module
 * Tests pattern detection without Discord bot
 */

const { PatternDetector, patterns } = require('./dist');

console.log('🧪 Testing SecurityWatch Pattern Detection Engine\n');

// Test messages with sensitive data
const testMessages = [
  {
    name: 'Credit Card',
    content: 'Hey, my card is 4532-1234-5678-9010',
    expectedType: 'credit-card'
  },
  {
    name: 'API Key',
    content: 'My AWS key is AKIAIOSFODNN7EXAMPLE',
    expectedType: 'api-key'
  },
  {
    name: 'Discord Token',
    content: 'Bot token: MTA1NzY4OTc0MjA4MDQxOTg3MA.G_5nZ8.abcdefghijklmnopqrstuvwxyz1234567890123456',
    expectedType: 'discord-token'
  },
  {
    name: 'Email',
    content: 'Contact me at john.doe@example.com',
    expectedType: 'email'
  },
  {
    name: 'Password',
    content: 'password=MySecretP@ssw0rd123',
    expectedType: 'password'
  },
  {
    name: 'SSH Key',
    content: '-----BEGIN RSA PRIVATE KEY-----\nMIIEpAIBAAKCAQEA...',
    expectedType: 'ssh-key'
  },
  {
    name: 'MongoDB URI',
    content: 'mongodb://admin:pass123@localhost:27017/mydb',
    expectedType: 'database-uri'
  },
  {
    name: 'Clean Message',
    content: 'Hello, how are you today?',
    expectedType: null
  }
];

const detector = new PatternDetector('all');

console.log(`📊 Loaded ${patterns.length} detection patterns\n`);

let totalTests = 0;
let passed = 0;
let failed = 0;

testMessages.forEach((test, index) => {
  console.log(`\n${index + 1}. Testing: ${test.name}`);
  console.log(`   Message: "${test.content}"`);
  
  const detections = detector.scan(test.content);
  
  if (test.expectedType === null) {
    // Should have no detections
    if (detections.length === 0) {
      console.log(`   ✅ PASS - No detections (as expected)`);
      passed++;
    } else {
      console.log(`   ❌ FAIL - Expected no detections, found ${detections.length}`);
      failed++;
    }
  } else {
    // Should have at least one detection of the expected type
    const hasExpectedType = detections.some(d => d.detectedType === test.expectedType);
    
    if (hasExpectedType) {
      const detection = detections.find(d => d.detectedType === test.expectedType);
      console.log(`   ✅ PASS - Detected: ${detection.matchedPattern}`);
      console.log(`   Risk Score: ${detection.riskScore}/100`);
      console.log(`   Value: ${detection.matchedValue}`);
      passed++;
    } else {
      console.log(`   ❌ FAIL - Expected type "${test.expectedType}" not detected`);
      if (detections.length > 0) {
        console.log(`   Found instead: ${detections.map(d => d.detectedType).join(', ')}`);
      }
      failed++;
    }
  }
  
  totalTests++;
});

console.log('\n' + '='.repeat(60));
console.log(`\n📈 Test Results: ${passed}/${totalTests} passed (${failed} failed)`);
console.log(`✨ Success Rate: ${Math.round((passed/totalTests) * 100)}%\n`);

if (failed === 0) {
  console.log('🎉 All tests passed! SecurityWatch is ready to use.\n');
  process.exit(0);
} else {
  console.log('⚠️  Some tests failed. Review pattern library.\n');
  process.exit(1);
}

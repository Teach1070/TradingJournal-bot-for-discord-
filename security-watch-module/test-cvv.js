/**
 * Test CVV detection
 */

const { PatternDetector } = require('./dist');

console.log('🧪 Testing CVV/CVC Detection\n');

const testMessages = [
  {
    name: 'Card with CVV labeled',
    content: 'Ma carte: 4532-1234-5678-9010 CVV: 123',
    expected: ['credit-card', 'cvv']
  },
  {
    name: 'Card with CVC',
    content: '5412-7534-8901-2345 CVC: 456',
    expected: ['credit-card', 'cvv']
  },
  {
    name: 'Card with code securite',
    content: 'Carte 4532123456789010 code securite 789',
    expected: ['credit-card', 'cvv']
  },
  {
    name: 'Card number followed by 3 digits',
    content: '4532123456789010 123',
    expected: ['credit-card', 'cvv']
  },
  {
    name: 'Full card info',
    content: 'Voici mes infos: 4532-1234-5678-9010 CVV2: 999 expire 12/25',
    expected: ['credit-card', 'cvv']
  }
];

const detector = new PatternDetector('all');

testMessages.forEach((test, index) => {
  console.log(`\n${index + 1}. ${test.name}`);
  console.log(`   Message: "${test.content}"`);
  
  const detections = detector.scan(test.content);
  
  console.log(`   ✅ Detected ${detections.length} items:`);
  detections.forEach(d => {
    console.log(`      - ${d.detectedType}: ${d.matchedValue} (risk: ${d.riskScore})`);
  });
  
  const types = detections.map(d => d.detectedType);
  const hasAll = test.expected.every(t => types.includes(t));
  
  if (hasAll) {
    console.log(`   ✅ All expected types found!`);
  } else {
    console.log(`   ⚠️  Missing: ${test.expected.filter(t => !types.includes(t)).join(', ')}`);
  }
});

console.log('\n✨ CVV detection is now active!\n');

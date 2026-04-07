#!/bin/bash
set -e

echo "🔨 Building SecurityWatch..."

# Build TypeScript module
echo "📦 Building security-watch-module..."
cd security-watch-module
npm install
npx tsc
cd ..

# Build Dashboard
echo "📦 Building dashboard..."
cd security-watch-dashboard
npm install
npm run build
cd ..

echo "✅ Build complete!"
echo "📁 Dashboard dist: $(ls -la security-watch-dashboard/dist 2>/dev/null || echo 'NOT FOUND')"

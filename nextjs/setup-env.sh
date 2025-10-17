#!/bin/bash

# Environment Setup Script for Clinical Lab Next.js Application
# This script helps you set up the required environment variables

echo "🔧 Setting up environment variables for Clinical Lab Next.js Application"
echo ""

# Check if .env.local already exists
if [ -f ".env.local" ]; then
    echo "⚠️  .env.local already exists. Backing up to .env.local.backup"
    cp .env.local .env.local.backup
fi

# Create .env.local file
echo "📝 Creating .env.local file..."
cat > .env.local << EOF
# OpenAI API Configuration
OPENAI_API_KEY=your_openai_api_key_here
EOF

echo "✅ .env.local file created successfully!"
echo ""
echo "🔑 Next steps:"
echo "1. Replace 'your_openai_api_key_here' with your actual OpenAI API key"
echo "2. Save the file"
echo "3. Restart your development server"
echo ""
echo "📖 For more information, see ENVIRONMENT_SETUP.md"

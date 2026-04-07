#!/bin/bash

# SecurityWatch Deployment Script
# Usage: ./deploy.sh [render|docker|local]

set -e

echo "🚀 SecurityWatch Deployment Script"
echo "=================================="

# Couleurs pour les logs
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Fonction de log
log_info() {
    echo -e "${GREEN}[INFO]${NC} $1"
}

log_warn() {
    echo -e "${YELLOW}[WARN]${NC} $1"
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Vérifier les prérequis
check_prerequisites() {
    log_info "Checking prerequisites..."
    
    if ! command -v node &> /dev/null; then
        log_error "Node.js is not installed"
        exit 1
    fi
    
    if ! command -v npm &> /dev/null; then
        log_error "npm is not installed"
        exit 1
    fi
    
    log_info "Node.js version: $(node --version)"
    log_info "npm version: $(npm --version)"
}

# Installation des dépendances
install_dependencies() {
    log_info "Installing dependencies..."
    npm install
    
    log_info "Building SecurityWatch module..."
    cd security-watch-module
    npm install
    npx tsc
    cd ..
}

# Déploiement Render
deploy_render() {
    log_info "Preparing for Render deployment..."
    
    if ! command -v render &> /dev/null; then
        log_warn "Render CLI not found. Installing..."
        npm install -g @render/cli
    fi
    
    log_info "Checking render.yaml..."
    if [ ! -f "render.yaml" ]; then
        log_error "render.yaml not found!"
        exit 1
    fi
    
    log_info "You can now deploy using:"
    echo "  1. Go to https://dashboard.render.com"
    echo "  2. Click 'New +' → 'Blueprint'"
    echo "  3. Connect your GitHub repository"
    echo "  4. Set environment variables:"
    echo "     - DISCORD_TOKEN"
    echo "     - ADMIN_PASSWORD"
}

# Déploiement Docker
deploy_docker() {
    log_info "Preparing for Docker deployment..."
    
    if ! command -v docker &> /dev/null; then
        log_error "Docker is not installed"
        exit 1
    fi
    
    if ! command -v docker-compose &> /dev/null; then
        log_error "Docker Compose is not installed"
        exit 1
    fi
    
    # Vérifier le fichier .env
    if [ ! -f ".env" ]; then
        log_warn ".env file not found. Creating from example..."
        cp .env.example .env
        log_warn "Please edit .env with your credentials before starting!"
        exit 1
    fi
    
    log_info "Building and starting services..."
    docker-compose up --build -d
    
    log_info "Services started!"
    echo "  - API: http://localhost:3001"
    echo "  - Database: localhost:5432"
    echo ""
    echo "View logs: docker-compose logs -f"
}

# Déploiement Local
deploy_local() {
    log_info "Preparing for local deployment..."
    
    # Vérifier le fichier .env
    if [ ! -f ".env" ]; then
        log_warn ".env file not found. Creating from example..."
        cp .env.example .env
        log_warn "Please edit .env with your credentials!"
        exit 1
    fi
    
    install_dependencies
    
    log_info "Starting bot..."
    npm start
}

# Menu principal
show_menu() {
    echo ""
    echo "Select deployment method:"
    echo "  1) Render.com (Cloud - Free)"
    echo "  2) Docker (VPS/Local)"
    echo "  3) Local (Development)"
    echo "  4) Exit"
    echo ""
    read -p "Enter choice [1-4]: " choice
    
    case $choice in
        1) deploy_render ;;
        2) deploy_docker ;;
        3) deploy_local ;;
        4) exit 0 ;;
        *) log_error "Invalid choice" && show_menu ;;
    esac
}

# Traitement des arguments
if [ $# -eq 0 ]; then
    show_menu
else
    case $1 in
        render) deploy_render ;;
        docker) deploy_docker ;;
        local) deploy_local ;;
        *) 
            echo "Usage: $0 [render|docker|local]"
            exit 1
            ;;
    esac
fi

echo ""
log_info "Deployment preparation complete!"

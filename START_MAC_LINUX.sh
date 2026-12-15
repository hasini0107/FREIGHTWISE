#!/bin/bash

# FREIGHTWISE Startup Script for Mac/Linux
# Python 3.12+ Compatible
# Automatically sets up and runs the entire system

echo "======================================"
echo "FREIGHTWISE - Startup Script (Mac/Linux)"
echo "Python 3.12+ Compatible"
echo "======================================"
echo ""

# Check Python
echo "[1/5] Checking Python installation..."
if ! command -v python3 &> /dev/null; then
    echo "ERROR: Python3 not found!"
    echo "Please install Python 3.12+ from: https://www.python.org/downloads/"
    exit 1
fi
PYTHON_VERSION=$(python3 --version)
echo "✓ Found: $PYTHON_VERSION"
echo ""

# Check Node
echo "[2/5] Checking Node.js installation..."
if ! command -v node &> /dev/null; then
    echo "ERROR: Node.js not found!"
    echo "Please install from: https://nodejs.org/"
    exit 1
fi
NODE_VERSION=$(node --version)
echo "✓ Found: Node $NODE_VERSION"
NODE_MAJOR=$(echo "$NODE_VERSION" | sed 's/^v//' | cut -d. -f1)
if [ "$NODE_MAJOR" -lt 20 ]; then
    echo "ERROR: Node.js 20.19+ is required (found $NODE_VERSION). Install Node 22 LTS from https://nodejs.org/"
    exit 1
fi
echo ""

# Create virtual environment
echo "[3/5] Setting up Python environment..."
if [ ! -d "venv" ]; then
    echo "Creating virtual environment..."
    python3 -m venv venv
fi
source venv/bin/activate
echo "✓ Virtual environment activated"
echo ""

# Install dependencies
echo "[4/5] Installing dependencies..."
cd backend
pip install --upgrade pip > /dev/null 2>&1
pip install -r requirements.txt
if [ $? -ne 0 ]; then
    echo "ERROR: Failed to install Python dependencies!"
    exit 1
fi
echo "✓ Python dependencies installed"
echo ""

# Generate data and train models
echo "[5/5] Generating data and training models..."
python3 setup.py --missing-only
if [ $? -ne 0 ]; then
    echo "ERROR: Failed to setup models!"
    exit 1
fi
echo "✓ Models trained and ready"
echo ""

# Save backend PID for cleanup
echo "Starting FREIGHTWISE backend server..."
python3 app.py &
BACKEND_PID=$!
echo "✓ Backend running (PID: $BACKEND_PID)"
sleep 3

# Setup and start frontend
echo "Setting up frontend..."
cd ../frontend
npm install --silent > /dev/null 2>&1
echo "✓ Frontend dependencies installed"

echo "Starting FREIGHTWISE frontend (React)..."
npm run dev &
FRONTEND_PID=$!
echo "✓ Frontend running (PID: $FRONTEND_PID)"

echo ""
echo "======================================"
echo "✅ FREIGHTWISE is running!"
echo ""
echo "Backend:  http://localhost:5000"
echo "Frontend: http://localhost:3000"
echo ""
echo "Open http://localhost:3000 in your browser"
echo ""
echo "Press Ctrl+C to stop"
echo "======================================"
echo ""

# Cleanup on exit
trap "kill $BACKEND_PID $FRONTEND_PID 2>/dev/null; echo ''; echo 'FREIGHTWISE stopped.'; exit 0" SIGINT SIGTERM

# Wait for processes
wait $BACKEND_PID $FRONTEND_PID 2>/dev/null

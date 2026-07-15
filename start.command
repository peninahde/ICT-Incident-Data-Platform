#!/bin/bash
cd "$(dirname "$0")"

echo ""
echo "Starting IATED..."
echo ""

docker compose up --build -d

echo ""
echo "Waiting for everything to start..."
sleep 5

open http://localhost
echo "Done. The website is at http://localhost"
echo "To stop the site later, run: docker compose down"

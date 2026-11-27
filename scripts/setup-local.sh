#!/usr/bin/env bash
# One-shot local bootstrap: install, env files, build, seed (seed needs MONGODB_URI).
set -euo pipefail
cd "$(dirname "$0")/.."

echo "==> Backend"
(cd backend && npm install && [ -f .env ] || cp .env.example .env && npm run build)

echo "==> Frontend"
(cd frontend && npm install && [ -f .env.local ] || cp .env.example .env.local && npm run build)

echo ""
echo "Done. Next steps:"
echo "  1. Put your MongoDB Atlas URI into backend/.env  (MONGODB_URI=...)"
echo "  2. cd backend && npm run seed        # roles + owner account (idempotent)"
echo "  3. npm run start:dev                # API on :4000"
echo "  4. cd ../frontend && npm run dev    # UI on :3000"

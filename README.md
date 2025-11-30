# NRSgirls Platform

A live streaming platform with unified DJ audio bus system for performers.

## Features

- **Live Streaming**: WebRTC-based audio/video streaming
- **Unified Audio Bus**: DJ audio synchronized across all rooms
- **Revenue Split**: 70% Performer / 10% DJ / 20% Platform
- **Real-time Tips**: Instant tips with Stripe Connect payouts
- **WebSocket Chat**: Real-time chat in streaming rooms
- **OBS Integration**: Direct OBS WebSocket integration

## Quick Start (Development)

### Prerequisites
- Node.js 18+
- PostgreSQL 15+
- Redis (optional, for sessions)
- Docker & Docker Compose (recommended)

### Option 1: Docker (Recommended)

```bash
# Clone and setup
cp backend/.env.example backend/.env
# Edit .env with your configuration

# Start all services
docker-compose up -d

# Run migrations
docker-compose exec backend npm run migrate
```

### Option 2: Manual Setup

```bash
# Backend
cd backend
cp .env.example .env
# Edit .env with your database credentials
npm install
npm run migrate
npm run dev

# Frontend (separate terminal)
cd frontend/nextjs
npm install
npm run dev
```

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                      NRSgirls Platform                      │
├─────────────────────────────────────────────────────────────┤
│  Frontend (Next.js)  │  Backend (Node.js/Express)          │
│  - React Components  │  - REST API (/api/*)                │
│  - Stripe Checkout   │  - WebSocket (Socket.io)            │
│  - WebRTC Client     │  - PostgreSQL (main DB)             │
│                      │  - Redis (cache/sessions)           │
├─────────────────────────────────────────────────────────────┤
│                    Audio Bus System                         │
│  ┌─────────┐    ┌─────────┐    ┌─────────┐                 │
│  │ DJ Feed │───▶│ Mixer   │───▶│ Rooms   │                 │
│  └─────────┘    └─────────┘    └─────────┘                 │
└─────────────────────────────────────────────────────────────┘
```

## API Endpoints

| Endpoint | Description |
|----------|-------------|
| `POST /api/auth/register` | Register new user |
| `POST /api/auth/login` | Login |
| `GET /api/performers` | List performers |
| `GET /api/rooms` | List live rooms |
| `POST /api/payments/tip` | Send tip |
| `POST /api/djs/apply` | Apply as DJ |

See full API documentation in `/backend/src/routes/`.

## Environment Variables

Key variables (see `backend/.env.example` for full list):

| Variable | Description |
|----------|-------------|
| `DATABASE_URL` | PostgreSQL connection string |
| `JWT_SECRET` | Secret for JWT tokens |
| `STRIPE_SECRET_KEY` | Stripe API key |
| `PERFORMER_SPLIT` | Performer revenue share (0.70) |
| `DJ_SPLIT` | DJ revenue share (0.10) |
| `PLATFORM_SPLIT` | Platform revenue share (0.20) |

## Revenue Split

The platform uses a **70/10/20** split:
- **70%** goes to the performer
- **10%** goes to the active DJ (if any)
- **20%** goes to the platform

When no DJ is active, performers receive **80%**.

## Deployment

### Production with Docker Compose

```bash
# Set production environment
export NODE_ENV=production

# Configure SSL certificates in nginx/ssl/
# - fullchain.pem
# - privkey.pem

# Start with production profile
docker-compose --profile production up -d
```

### Cloud Deployment (GCP/AWS)

1. **Database**: Cloud SQL (PostgreSQL) or RDS
2. **Backend**: Cloud Run, App Engine, or ECS
3. **Frontend**: Vercel, Cloud Run, or S3+CloudFront
4. **Redis**: Cloud Memorystore or ElastiCache

## Testing

```bash
cd backend
npm test
```

## Project Structure

```
nrsgirlsv3/
├── backend/
│   ├── src/
│   │   ├── controllers/     # Business logic
│   │   ├── routes/          # API endpoints
│   │   ├── middleware/      # Auth, validation
│   │   ├── services/        # External services
│   │   ├── websocket/       # Real-time handlers
│   │   └── config/          # Configuration
│   ├── migrations/          # Database migrations
│   └── tests/               # Test files
├── frontend/nextjs/         # Next.js frontend
├── nginx/                   # Nginx config
└── docker-compose.yml       # Docker orchestration
```

## Documentation

- [Technical Spec](/nrsgirls-platform/docs/TECHNICAL_SPEC.md)
- [Business Plan](/nrsgirls-platform/docs/BUSINESS_PLAN.md)
- [Deployment Guide](/docs/DEPLOYMENT.md)

## License

Proprietary - All rights reserved

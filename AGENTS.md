# AGENTS.md - Server Development Guidelines

## Project Overview

This is an **Express** backend with **Prisma ORM** and **TypeScript**. The project uses **Bun** as the package manager.

## Build / Lint / Test Commands

```bash
# Development
bun run dev              # Start server with ts-node-dev (hot reload)

# Build
bun run build           # Compile TypeScript
bun run start           # Start production server

# Database
bun run prisma:generate # Generate Prisma client
bun run prisma:migrate  # Run migrations
bun run prisma:studio   # Open Prisma Studio
bun run prisma:push     # Push schema to database
bun run db:seed         # Seed the database

# Linting
bun run lint            # Run ESLint
```

> **Note:** Do not write tests unless explicitly requested by the user.

## Code Style Guidelines

### General Conventions

- **Package Manager**: Always use `bun` (not npm/yarn/pnpm)
- **No Comments**: Do not add comments unless explaining complex business logic
- **Strict TypeScript**: `strict: true` is enabled in tsconfig.json

### Naming Conventions

- **Files**: kebab-case (e.g., `api-client.ts`, `users-service.ts`)
- **Interfaces/Types**: PascalCase (e.g., `User`, `CreateUserDto`)
- **Variables/Functions**: camelCase
- **Constants**: UPPER_SNAKE_CASE

### Database (Prisma)

- Use Prisma ORM for all database operations
- Run `bun run prisma:generate` after any schema changes
- Use Prisma Studio (`bun run prisma:studio`) for debugging
- Follow the existing schema patterns in `prisma/schema.prisma`

### API Patterns

- Use Zod for request validation
- RESTful endpoint design in `src/modules/`
- Modular monolith pattern: each module has its own routes, controllers, and services
- Error handling: throw appropriate HTTP status codes

### Authentication

- JWT-based authentication
- Use bcryptjs for password hashing

### Project Structure

```
src/
├── modules/           # Feature modules (e.g., users, parents, tutors)
│   ├── routes.ts     # Express routes
│   ├── controller.ts # Request handlers
│   └── service.ts    # Business logic
├── middleware/        # Express middleware (auth, validation, etc.)
├── lib/              # Shared utilities
└── server.ts         # Entry point
```

## Environment Variables

Copy `.env.example` to `.env` and configure:

- `DATABASE_URL` - PostgreSQL connection string
- `JWT_SECRET` - JWT signing secret
- `PORT` - Server port (default: 3001)

## Common Tasks

### Adding a new module

1. Create folder in `src/modules/`
2. Add routes, controller, and service files
3. Import and register routes in `src/server.ts`
4. Add Prisma model in `prisma/schema.prisma` if needed

### Running migrations

```bash
bun run prisma:migrate --name migration_name
```

### Seeding the database

```bash
bun run db:seed
```

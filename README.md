# SynCo | Real-Time Collaborative Platform

SynCo is a production-grade, real-time document collaboration and communication platform built from scratch. It utilizes **Next.js App Router**, **Node/Express**, **Socket.IO**, and **MongoDB** to enable seamless, conflict-free collaborative writing using custom fractional-indexing CRDT algorithms.

### 🌐 Live Demo: [https://client-lac-iota.vercel.app](https://client-lac-iota.vercel.app)

---

## 🏗️ Architecture Diagram

```mermaid
graph TD
    subgraph Client [Client - Next.js]
        C[Zustand Stores] --> UI[React/Tailwind Components]
        UI --> E[CRDT Collaborative Editor]
        UI --> CH[Real-time Chat Panel]
        E --> S_Cli[Socket.IO Client]
        CH --> S_Cli
    end

    subgraph Reverse Proxy
        NG[Nginx Server]
    end

    subgraph Backend [Backend - Express.js]
        S_Cli <-->|WebSockets| S_Hub[Socket.IO Event Hub]
        UI <-->|REST API| REST[API Routers]
        REST --> Auth[JWT Token Rotation Guard]
        REST --> DB[Mongoose Connection]
        S_Hub --> CRDT_Merge[CRDT Operational Merge]
        CRDT_Merge --> DB
    end

    subgraph Database
        DB <--> MDB[(MongoDB Database)]
        S_Hub <-->|Scaling Adapter| RD[(Redis Cache)]
    end

    NG -->|Port 80 -> Port 3000| Client
    NG -->|Port 80/api -> Port 5000| Backend
    NG -->|Port 80/socket.io -> Port 5000| S_Hub
```

---

## 📂 Project Structure

```
interactiveapp/
├── shared/                   # Shared TypeScript models & algorithms
│   └── src/
│       ├── types/            # Shared database and socket interfaces
│       └── crdt/             # Fractional Indexing CRDT logic
├── server/                   # Express & Socket.IO server
│   ├── src/
│   │   ├── config/           # DB connection
│   │   ├── middleware/       # Auth guards, error boundary, upload
│   │   ├── models/           # Mongoose schemas
│   │   ├── routes/           # Express API routing mapping
│   │   ├── controllers/      # Route logic handlers
│   │   └── socket/           # WebSocket room managers & events
│   └── package.json
└── client/                   # Next.js App Router client
    ├── src/
    │   ├── app/              # Views, layout, pages
    │   ├── components/       # Custom premium UI elements
    │   ├── hooks/            # useCRDT and custom socket hooks
    │   ├── store/            # Zustand auth, socket, and workspace stores
    │   └── utils/            # Custom API client with automatic token refreshing
    └── package.json
```

---

## 🔌 API Documentation

### Auth `/api/auth`
- `POST /signup`: Registers user. Needs `name`, `email`, `password`.
- `POST /login`: Logs in user, returns `accessToken` and `refreshToken`.
- `POST /refresh`: Rotates tokens using the `refreshToken`.
- `POST /logout`: Invalidates session token.
- `GET /me` (Protected): Retrieves current user profile.

### Users `/api/users`
- `PUT /profile` (Protected): Update profile name, password, email, and upload an avatar file (`multipart/form-data`).

### Workspaces `/api/workspaces`
- `GET /` (Protected): Lists user workspaces.
- `POST /` (Protected): Create workspace. Needs `name`, `description`, `icon`.
- `POST /join` (Protected): Join a workspace. Needs `inviteCode`.
- `GET /:id` (Protected): Get workspace detail, members, and pinned documents.
- `DELETE /:id` (Protected): Delete workspace (Owner only).

### Documents `/api/documents`
- `GET /workspace/:workspaceId` (Protected): List documents.
- `POST /` (Protected): Create document in a workspace. Needs `title`, `workspaceId`.
- `GET /:id` (Protected): Fetch full document content and CRDT index.
- `PUT /:id/pin` (Protected): Toggle pin status in workspace.
- `POST /:id/versions` (Protected): Save a manual version checkpoint.
- `GET /:id/versions` (Protected): Fetch document version history.
- `POST /:id/versions/:versionId/restore` (Protected): Restore document to specific version state.
- `DELETE /:id` (Protected): Delete document.

### Chat `/api/chat`
- `GET /workspace/:workspaceId` (Protected): Fetch workspace messages with cursor-based infinite scroll.
- `POST /workspace/:workspaceId/upload` (Protected): Upload file attachment for chat message.

---

## 🔧 Environment Variables

### Server (`server/.env`)
```env
PORT=5000
NODE_ENV=production
MONGODB_URI=mongodb://localhost:27017/collaborative_platform
JWT_SECRET=super_secret_access_token_key_12345
JWT_REFRESH_SECRET=super_secret_refresh_token_key_67890
CORS_ORIGIN=http://localhost:3000
# REDIS_URL=redis://localhost:6379 # Optional
```

### Client (`client/.env.local`)
```env
NEXT_PUBLIC_API_URL=http://localhost:5000/api
NEXT_PUBLIC_SOCKET_URL=http://localhost:5000
```

---

## 🚀 Running Locally

### Docker Compose (Recommended)
Make sure you have Docker installed. From the root directory, run:
```bash
docker-compose up --build
```
The platform will boot up, and the reverse proxy will expose the application on **`http://localhost`**.

### Manual Boot Setup

1. **Start MongoDB**: Ensure MongoDB is running locally on port `27017`.
2. **Start Backend**:
   ```bash
   cd server
   npm install
   npm run build
   npm start
   ```
3. **Start Frontend**:
   ```bash
   cd client
   npm install
   npm run build
   npm start
   ```
4. Access the application on **`http://localhost:3000`**.

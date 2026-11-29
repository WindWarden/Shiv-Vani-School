# Shiv Vani Model Sr. Sec. School — 3D Multiplayer Campus

Cross-platform (Laptop + Mobile Touch) 3D multiplayer school explorer built with Three.js, Vite, Express, and Socket.io.

## Local Development (Single Port)

```bash
npm install
npm run dev
```

Open `http://localhost:5173/` (Vite proxies `/socket.io` WebSockets directly to `server.js` on port `3001`).

## Production / 24/7 Cloud Hosting (Render / Railway / Fly.io)

1. Push this project folder to a GitHub repository.
2. On **Render**, create a new **Web Service** (or use `render.yaml` Blueprint):
   - **Build Command:** `npm install && npm run build`
   - **Start Command:** `NODE_ENV=production node server.js`
   - **Health Check Path:** `/health`
3. Socket.io automatically connects to `window.location.origin` over HTTPS/WSS.

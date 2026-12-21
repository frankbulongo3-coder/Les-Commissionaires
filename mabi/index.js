// Mabi — cPanel / Node entry point
// ---------------------------------
// This root index.js lets cPanel's "Setup Node.js App" start Mabi
// without any path configuration: Startup file = index.js
//
// It simply boots the real server (server/index.js), which listens
// on process.env.PORT (assigned automatically by cPanel) and serves
// both the API and the built web app (client/dist).

import './server/index.js';

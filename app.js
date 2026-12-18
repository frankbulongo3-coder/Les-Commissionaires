// Namecheap cPanel / Phusion Passenger Entry Point
process.env.NODE_ENV = process.env.NODE_ENV || 'production';
require('./backend/dist/server.js');

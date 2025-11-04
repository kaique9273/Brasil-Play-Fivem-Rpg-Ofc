/**
 * db.js - simple SQLite wrapper using better-sqlite3
 */
const Database = require('better-sqlite3');
const path = require('path');
const db = new Database(path.join(__dirname,'../data/orders.db'));
db.prepare(`CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nick TEXT, email TEXT, coins INTEGER, total REAL, currency TEXT,
  method TEXT, payment_status TEXT, provider_id TEXT, created_at TEXT
)`).run();

module.exports = {
  createOrder: ({nick,email,coins,total,currency,method,payment_status})=>{
    const stmt = db.prepare('INSERT INTO orders (nick,email,coins,total,currency,method,payment_status,created_at) VALUES (?,?,?,?,?,?,?,datetime("now"))');
    const info = stmt.run(nick,email,coins,total,currency,method,payment_status || 'pending');
    return {id: info.lastInsertRowid, nick,email,coins,total,currency,method};
  },
  markOrderPaid: (orderId, provider, providerId)=>{
    const stmt = db.prepare('UPDATE orders SET payment_status = ?, provider_id = ? WHERE id = ?');
    stmt.run('paid', providerId || provider, orderId);
  },
  getOrder: (orderId)=>{
    return db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
  },
  getAllOrders: ()=>{
    return db.prepare('SELECT id,nick,email,coins,total,currency,method,payment_status,provider_id,created_at FROM orders ORDER BY id DESC').all();
  }
};

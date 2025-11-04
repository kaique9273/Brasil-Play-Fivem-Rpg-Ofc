/**
 * server.js - updated with simple admin panel (username/password from .env)
 */
const express = require('express');
const bodyParser = require('body-parser');
const path = require('path');
const fetch = require('node-fetch');
const Stripe = require('stripe');
const session = require('express-session');
const db = require('./db');
require('dotenv').config();

const app = express();
app.use(bodyParser.json());
app.use(express.static(path.join(__dirname, '../frontend')));
app.use('/admin_static', express.static(path.join(__dirname, 'admin')));

app.use(session({
  secret: process.env.SESSION_SECRET || 'change_this_secret',
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 1000*60*60*4 }
}));

const stripe = Stripe(process.env.STRIPE_SECRET_KEY || 'sk_test_...');

// Simple helper to require admin login
function requireAdmin(req, res, next){
  if(req.session && req.session.isAdmin) return next();
  return res.status(401).json({message:'Unauthorized'});
}

// Public API to create order (same as before)
app.post('/api/create-order', async (req, res) => {
  try {
    const {nick,email,coins,method} = req.body;
    const qty = Math.max(1, Math.round(Number(coins)||1));
    const total = qty * 1.00; // 1 coin = R$1

    const order = db.createOrder({nick,email,coins:qty,total,currency:'BRL',method,payment_status:'pending'});

    if(method === 'stripe'){
      const session = await stripe.checkout.sessions.create({
        payment_method_types: ['card'],
        mode: 'payment',
        line_items: [{price_data: {currency: 'brl',product_data:{name:`Coins SAMP (${qty})`},unit_amount: Math.round(total*100)},quantity:1}],
        success_url: process.env.SUCCESS_URL || 'http://localhost:3000/?success=1',
        cancel_url: process.env.CANCEL_URL || 'http://localhost:3000/?cancel=1',
        metadata: {order_id: order.id.toString()}
      });
      return res.json({checkoutUrl: session.url});
    } else if(method === 'picpay'){
      const picpayToken = process.env.PICPAY_TOKEN || '';
      if(!picpayToken) return res.status(400).json({message:'PICPAY_TOKEN não configurado'});
      const body = {
        referenceId: order.id.toString(),
        callbackUrl: process.env.PICPAY_CALLBACK || '',
        returnUrl: process.env.SUCCESS_URL || 'http://localhost:3000',
        value: total.toFixed(2),
        expiresAt: new Date(Date.now()+1000*60*60).toISOString(),
        buyer: {name: nick, email}
      };
      const r = await fetch('https://app-api.picpay.com/merchant/v1/transactions', {
        method:'POST',
        headers:{'Content-Type':'application/json','x-picpay-token': picpayToken},
        body: JSON.stringify(body)
      });
      const json = await r.json();
      return res.json(json);
    } else if(method === 'pagseguro' || method === 'pagbank'){
      const token = process.env.PAGBANK_TOKEN || '';
      if(!token) return res.status(400).json({message:'PAGBANK_TOKEN não configurado'});
      const body = {
        referenceId: order.id.toString(),
        amount: {value: total.toFixed(2), currency: 'BRL'},
        callbackUrl: process.env.PAGBANK_CALLBACK || '',
        buyer: {name: nick, email}
      };
      const r = await fetch('https://api.pagbank.com.br/paymentlink/v1/charges', {
        method:'POST',
        headers:{'Content-Type':'application/json','Authorization': 'Bearer ' + token},
        body: JSON.stringify(body)
      });
      const json = await r.json();
      return res.json(json);
    } else {
      return res.status(400).json({message:'Método de pagamento desconhecido'});
    }
  } catch(err){
    console.error(err);
    res.status(500).json({message: err.message});
  }
});

// Admin static (HTML) served at /admin
app.get('/admin', (req, res) => {
  res.sendFile(path.join(__dirname, 'admin', 'admin.html'));
});

// Admin login (POST) - set session
app.post('/api/admin/login', (req, res) => {
  const {username, password} = req.body;
  const ADMIN_USER = process.env.ADMIN_USER || 'admin';
  const ADMIN_PASS = process.env.ADMIN_PASS || '1234';
  if(username === ADMIN_USER && password === ADMIN_PASS){
    req.session.isAdmin = true;
    req.session.adminUser = username;
    return res.json({ok:true});
  }
  return res.status(401).json({message:'Credenciais inválidas'});
});

// Admin logout
app.post('/api/admin/logout', (req, res) =>{
  req.session.destroy(()=>{});
  res.json({ok:true});
});

// Admin: list orders
app.get('/api/admin/orders', requireAdmin, (req, res) => {
  const dbAll = db.getAllOrders();
  res.json({orders: dbAll});
});

// Admin: mark order as 'delivered' (add manual note)
app.post('/api/admin/credit', requireAdmin, (req, res) => {
  const {orderId, note} = req.body;
  if(!orderId) return res.status(400).json({message:'orderId required'});
  const order = db.getOrder(orderId);
  if(!order) return res.status(404).json({message:'Order not found'});
  db.markOrderPaid(orderId, 'manual', note || 'Credited manually by admin');
  res.json({ok:true});
});

// Serve frontend index.html
app.get('/', (req,res)=> res.sendFile(path.join(__dirname,'../frontend/index.html')));

// Example Stripe webhook endpoint
app.post('/webhook/stripe', bodyParser.raw({type:'application/json'}), (req, res) => {
  try {
    const evt = JSON.parse(req.body.toString());
    if(evt.type === 'checkout.session.completed'){
      const session = evt.data.object;
      const orderId = session.metadata?.order_id;
      if(orderId){
        db.markOrderPaid(orderId, 'stripe', session.id);
        console.log('Order paid:', orderId);
      }
    }
  } catch(e){
    console.error('Webhook error', e);
  }
  res.sendStatus(200);
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, ()=> console.log('Server running on port', PORT));

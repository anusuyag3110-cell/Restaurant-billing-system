const express = require('express');
const cors = require('cors');
const path = require('path');
const QRCode = require('qrcode');
const { readAllInvoices, addInvoice } = require('./storage/invoiceStore');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

// Get all invoices
app.get('/api/invoices', (req, res) => {
  try {
    const invoices = readAllInvoices();
    res.json(invoices);
  } catch (err) {
    console.error('Error reading invoices', err);
    res.status(500).json({ error: 'Failed to load invoices' });
  }
});

// Create new invoice
app.post('/api/invoices', (req, res) => {
  const body = req.body || {};
  const items = Array.isArray(body.items) ? body.items : [];
  const total = typeof body.total === 'number' ? body.total : null;

  if (!items.length || total === null) {
    return res.status(400).json({ error: 'Invalid invoice payload' });
  }

  const invoice = {
    id: Date.now(),
    items,
    total,
    date: body.date || new Date().toISOString(),
  };

  try {
    const saved = addInvoice(invoice);
    res.status(201).json(saved);
  } catch (err) {
    console.error('Error saving invoice', err);
    res.status(500).json({ error: 'Failed to save invoice' });
  }
});

// Generate QR code for a given payment URL
app.post('/api/qr', async (req, res) => {
  try {
    const { paymentUrl } = req.body || {};
    if (!paymentUrl || typeof paymentUrl !== 'string') {
      return res.status(400).json({ error: 'paymentUrl is required' });
    }

    const dataUrl = await QRCode.toDataURL(paymentUrl, {
      width: 200,
      margin: 2,
      color: {
        dark: '#000000',
        light: '#FFFFFF',
      },
    });

    res.json({ dataUrl });
  } catch (err) {
    console.error('Error generating QR', err);
    res.status(500).json({ error: 'Failed to generate QR code' });
  }
});

// Optionally serve static files from current directory
app.use(express.static(path.join(__dirname)));

// Root route
app.get('/', (req, res) => {
  res.send('Billing system backend is running');
});

app.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});

const express = require('express');
const cors = require('cors');
const { MongoClient } = require('mongodb');

const app = express();
app.use(cors());
app.use(express.json());

const uri =
  "mongodb+srv://veladrywash_db_user:obZkgXyvKDyUU0SX@cluster0.7mbhcd8.mongodb.net/retryWrites=true&w=majority&appName=Cluster0";
const client = new MongoClient(uri);

app.post('/api/orders', async (req, res) => {
  try {
    await client.connect();
    const db = client.db('orders');
    const collection = db.collection('orders');
    await collection.insertOne(req.body);
    res.status(201).send({ message: 'Order added!' });
  } catch (err) {
    res.status(500).send({ error: err.message });
  } finally {
    await client.close();
  }
});


app.get('/api/orders', async (req, res) => {
  try {
    await client.connect();
    const db = client.db('orders');
    const collection = db.collection('orders');
    const orders = await collection.find().toArray();
    res.send(orders);
  } catch (err) {
    res.status(500).send({ error: err.message });
  } finally {
    await client.close();
  }
});

// Delete order by id

app.delete('/api/orders/:id', async (req, res) => {
  try {
    await client.connect();
    const db = client.db('orders');
    const collection = db.collection('orders');
    const result = await collection.deleteOne({ id: String(req.params.id) });
    if (result.deletedCount === 1) {
      res.send({ message: 'Order deleted!' });
    } else {
      res.status(404).send({ error: 'Order not found' });
    }
  } catch (err) {
    res.status(500).send({ error: err.message });
  } finally {
    await client.close();
  }
});

// Delete all orders
app.delete('/api/orders', async (req, res) => {
  try {
    await client.connect();
    const db = client.db('orders');
    const collection = db.collection('orders');
    const result = await collection.deleteMany({});
    res.send({ message: `Deleted ${result.deletedCount} orders!` });
  } catch (err) {
    res.status(500).send({ error: err.message });
  } finally {
    await client.close();
  }
});

app.listen(4000, () => console.log('Server running on port 4000'));

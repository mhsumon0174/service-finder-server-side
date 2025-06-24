require('dotenv').config()
const jwtSecret = process.env.JWT_ACCESS_SECRET;
if (!jwtSecret) {
  console.error('FATAL ERROR: JWT_ACCESS_SECRET is not defined.');
  process.exit(1); // stop the app
}
const express = require('express')
const cors = require('cors')
const app = express()
const { MongoClient, ServerApiVersion, ObjectId } = require('mongodb')
const jwt = require('jsonwebtoken')
const cookieParser = require('cookie-parser')
const port = process.env.PORT || 3000




app.use(
    cors({
        origin: ['http://localhost:5173',
            'https://assignment-11-80e0c.web.app',
            'https://assignment-11-80e0c.firebaseapp.com'],
        credentials: true,
    }),
)
app.use(express.json())
app.use(cookieParser())


// const logger = (req, res, next) => {
//     console.log('Inside The logger middleware')
//     next()
// }


const verifyToken = (req, res, next) => {
    const token = req?.cookies?.token


    if (!token) {
        return res.status(401).send({ message: 'Unauthorized Access' })
    } else {
        jwt.verify(token, jwtSecret, (err, decoded) => {
            if (err) {
                return res.status(401).send({ message: 'Unauthorized Access' })
            } else {
                req.decoded = decoded
                next()
            }
        })
    }
}
const uri = `mongodb+srv://${ process.env.DB_USER }:${ process.env.DB_PASS }@cluster0.bmxnvu5.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0`

// Create a MongoClient with a MongoClientOptions object to set the Stable API version
const client = new MongoClient(uri, {
    serverApi: {
        version: ServerApiVersion.v1,
        strict: true,
        deprecationErrors: true,
    },
})

async function run() {
    try {
        // Connect the client to the server	(optional starting in v4.7)
        // await client.connect();
        const serviceCollection = client.db('serviceDB').collection('services')
        const reviewCollection = client.db('serviceDB').collection('reviews')
        const usersCollection = client.db('serviceDB').collection('users')

        app.post('/jwt', async (req, res) => {
            try {
                const user = req.body
                const token = jwt.sign(user, jwtSecret, {
                    expiresIn: '1d',
                })
                res
                    .cookie('token', token, {
                        httpOnly: true,
                        secure: process.env.NODE_ENV === 'production',
                        sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'strict',
                    })
                    .send({
                        status: true,
                    })
            } catch (error) {
                res.send({
                    status: true,
                    error: error.message,
                })
            }
        })


        app.get('/services', async (req, res) => {
            const { limit, email, category, search } = req.query

            let query = {}

            if (email) {
                query.email = email
            }

            if (category) {
                query.category = category
            }

            if (search) {
                query.$or = [
                    { title: { $regex: search, $options: 'i' } },
                    { company: { $regex: search, $options: 'i' } },
                    { description: { $regex: search, $options: 'i' } },
                ]
            }

            let cursor = serviceCollection.find(query)

            if (limit) {
                cursor = cursor.limit(parseInt(limit))
            }

            const result = await cursor.toArray()
            res.send(result)
        })
        app.get('/myservices', verifyToken, async (req, res) => {
            const email = req.query.email

            if (email !== req.decoded.email) {
                return res.status(403).send({ message: 'Forbidden access' })
            } else {
                const cursor = { email: email }

                const result = await serviceCollection.find(cursor).toArray()
                res.send(result)
            }
        })
        app.post('/logout', async (req, res) => {
            const user = req.body
            res
                .clearCookie('token', {
                    maxAge: 0,
                    secure: process.env.NODE_ENV === 'production' ? true : false,
                    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'strict',
                })
                .send({ status: true })
        })


        app.get('/services/:id', async (req, res) => {
            const id = req.params.id
            const cursor = { _id: new ObjectId(id) }
            const result = await serviceCollection.findOne(cursor)
            res.send(result)
        })
        app.put('/services/:id', verifyToken, async (req, res) => {
          
            const id = req.params.id
            const data = req.body
            const email = data.email
            if (email !== req.decoded.email) {
                return res.status(403).send({ message: 'Forbidden access' })
            } else {
                const cursor = { _id: new ObjectId(id) }
                const options = { upsert: true }
                const updatedDoc = {
                    $set: data,
                }
                const result = await serviceCollection.updateOne(
                    cursor,
                    updatedDoc,
                    options,
                )
                res.send(result)
            }
        })
        app.post('/addservices', verifyToken, async (req, res) => {
          console.log('JWT_SECRET:', process.env.JWT_ACCESS_SECRET)
            const data = req.body
            const email = data.email
            if (email !== req.decoded.email) {
                return res.status(403).send({ message: 'Forbidden access' })
            } else {
                const result = await serviceCollection.insertOne(data)
                res.send(result)
            }
        })

        app.delete('/services/:id', verifyToken, async (req, res) => {
            const id = req.params.id
            const email = req.body.email
            if (email !== req.decoded.email) {
                return res.status(403).send({ message: 'Forbidden access' })
            } else {
                const query = { _id: new ObjectId(id) }
                const result = await serviceCollection.deleteOne(query)
                res.send(result)
            }
        })

        app.post('/addReviews', verifyToken, async (req, res) => {
            const data = req.body
            const email = data.email
            if (email !== req.decoded.email) {
                return res.status(403).send({ message: 'Forbidden access' })
            } else {
                const result = await reviewCollection.insertOne(data)
                res.send(result)
            }
        })
        app.get('/reviews', async (req, res) => {
            const email = req.query.email
            const cursor = { email: email }
            if (email) {
                const result = await reviewCollection.find(cursor).toArray()
                res.send(result)
            } else {
                const result = await reviewCollection.find().toArray()
                res.send(result)
            }
        })
        app.get('/myreviews', verifyToken, async (req, res) => {
            const email = req.query.email

            if (email !== req.decoded.email) {
                return res.status(403).send({ message: 'Forbidden access' })
            } else {
                const cursor = { email: email }
                const result = await reviewCollection.find(cursor).toArray()
                res.send(result)
            }
        })
        app.get('/reviews/:id', async (req, res) => {
            const id = req.params.id
            const cursor = { serviceId: id }

            const result = await reviewCollection.find(cursor).toArray()
            res.send(result)
        })
        app.get('/editreviews/:id', async (req, res) => {
            const id = req.params.id
            const cursor = { _id: new ObjectId(id) }

            const result = await reviewCollection.find(cursor).toArray()
            res.send(result)
        })
        app.patch('/editreviews/:id', verifyToken, async (req, res) => {
            const id = req.params.id
            const data = req.body
            const email = data.email
            if (email !== req.decoded.email) {
                return res.status(403).send({ message: 'Forbidden access' })
            } else {
                const cursor = { _id: new ObjectId(id) }
                const updatedDoc = {
                    $set: data,
                }
                const result = await reviewCollection.updateOne(cursor, updatedDoc)

                res.send(result)
            }
        })
        app.delete('/reviews/:id', verifyToken, async (req, res) => {
            const id = req.params.id
            const email = req.body.email
            if (email !== req.decoded.email) {
                return res.status(403).send({ message: 'Forbidden access' })
            } else {
                const query = { _id: new ObjectId(id) }
                const result = await reviewCollection.deleteOne(query)
                res.send(result)
            }
        })
        app.post('/users', async (req, res) => {
            const email = req.body
            const query = { email: email }
            const existingUser = await usersCollection.findOne(query)
            if (existingUser) {
                return res.send({ message: 'User already exists' })
            } else {
                const result = await usersCollection.insertOne(email)
                res.send(result)
            }
        })
        app.get('/users', async (req, res) => {
            const result = await usersCollection.find().toArray()
            res.send(result)
        })
        app.get('/stats', async (req, res) => {
            const totalUsers = await usersCollection.countDocuments()
            const totalServices = await serviceCollection.countDocuments()
            const totalReviews = await reviewCollection.countDocuments()

            res.send({ totalUsers, totalServices, totalReviews })
        })

        // Send a ping to confirm a successful connection
        // await client.db("admin").command({ ping: 1 });
        // console.log(
        //     "Pinged your deployment. You successfully connected to MongoDB!"
        // );
    } finally {
        // Ensures that the client will close when you finish/error
        // await client.close();
    }
}
run().catch(console.dir)

app.get('/', (req, res) => {
    res.send('Hello From Backend')
})
app.listen(port, () => {
    console.log(`Backend is running on Port ${ port }`)
})

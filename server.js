// const express = require('express')
// const app = express();
// const db = require('./db');
// require('dotenv').config();

// const bodyParser = require('body-parser'); 
// app.use(bodyParser.json()); // req.body
// const PORT = process.env.PORT || 8000;

// // Import the router files
// const userRoutes = require('./routes/userRoutes');
// const candidateRoutes = require('./routes/candidateRoutes');

// // Use the routers
// app.use('/user', userRoutes);
// app.use('/candidate', candidateRoutes);

// const path = require("path");

// app.use(express.static(path.join(__dirname, "frontend/build")));

// app.get("*", (req, res) => {
//   res.sendFile(path.join(__dirname, "frontend/build/index.html"));
// });

// app.listen(PORT, ()=>{
//     console.log('listening on port 8000');
// });

// const cors = require("cors");

// app.use(cors({
//   origin: "http://localhost:3000",
//   credentials: true
// }));

const express = require('express');
const cors = require('cors');
const app = express();
const db = require('./db');
require('dotenv').config();

app.use(cors({
  origin: "http://localhost:3000"
}));

app.use(express.json());
app.use("/uploads", express.static("uploads"));


const PORT = process.env.PORT || 8000;

const userRoutes = require('./routes/userRoutes');
const candidateRoutes = require('./routes/candidateRoutes');

app.use('/user', userRoutes);
app.use('/candidate', candidateRoutes);

app.listen(PORT, ()=>{
    console.log('listening on port 8000');
});


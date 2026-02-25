const express = require('express');
const router = express.Router();
const User = require('./../models/user');
const upload = require("../middleware/upload");
const twilio = require("twilio");
require("dotenv").config();


const {jwtAuthMiddleware, generateToken} = require('./../jwt');

const client = twilio(
  process.env.TWILIO_ACCOUNT_SID,
  process.env.TWILIO_AUTH_TOKEN
);

const otpStore = {}; // temporary storage

router.get("/ping", (req, res) => {
  res.send("PING WORKING");
});

const FormData = require("form-data");
const axios = require("axios");
const fs = require("fs");

router.post(
  "/signup",
  upload.fields([
    { name: "passportPhoto", maxCount: 1 },
    { name: "voterIdImage", maxCount: 1 }
  ]),
  async (req, res) => {
    try {

      if (!req.files || !req.files.passportPhoto) {
        return res.status(400).json({ error: "Passport photo missing" });
      }

      // 🔥 IMPORTANT: correct way to access file
      const passportPath = req.files.passportPhoto[0].path;

      console.log("Passport file received:", passportPath);

      const formData = new FormData();
      formData.append("image", fs.createReadStream(passportPath));

      const aiResponse = await axios.post(
        "http://127.0.0.1:5001/generate-embedding",
        formData,
        { headers: formData.getHeaders() }
      );

      const embedding = aiResponse.data.embedding;

      const newUser = new User({
        ...req.body,
        faceEmbedding: embedding
      });

      await newUser.save();

      res.json({ message: "Signup successful" });

    } catch (err) {
      console.log("SIGNUP ERROR:", err);
      res.status(500).json({ error: "Signup failed" });
    }
  }
);

router.post("/verify-face", async (req, res) => {
  try {
    const { email, liveImage } = req.body;

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    // Convert base64 image to buffer
    const base64Data = liveImage.replace(/^data:image\/\w+;base64,/, "");
    const buffer = Buffer.from(base64Data, "base64");

    const formData = new FormData();
    formData.append("image", buffer, {
      filename: "live.jpg",
      contentType: "image/jpeg",
    });

    // Generate embedding for live image
    const aiResponse = await axios.post(
      "http://127.0.0.1:5001/generate-embedding",
      formData,
      { headers: formData.getHeaders() }
    );

    const liveEmbedding = aiResponse.data.embedding;

    // Compare embeddings
    const verifyResponse = await axios.post(
      "http://127.0.0.1:5001/verify-face",
      {
        emb1: user.faceEmbedding,
        emb2: liveEmbedding,
      }
    );

    res.json(verifyResponse.data);

  } catch (err) {
    console.log("VERIFY ERROR:", err);
    res.status(500).json({ error: "Verification failed" });
  }
});

// otp Route
router.post("/send-otp", async (req, res) => {
  const { phone } = req.body;

  try {
    const otp = Math.floor(100000 + Math.random() * 900000);

    otpStore[phone] = {
      otp,
      expiresAt: Date.now() + 5 * 60 * 1000 // 5 minutes expiry
    };

    await client.messages.create({
      body: `Your VoteSecure OTP is ${otp}`,
      from: process.env.TWILIO_PHONE_NUMBER,
      to: `+91${phone}`
    });

    res.status(200).json({ message: "OTP sent successfully" });

  } catch (error) {
  console.log("Twilio Error:", error.message);
  console.log("Full Error:", error);
  res.status(500).json({ message: error.message });
}

  // } catch (error) {
  //   console.log(error);
  //   res.status(500).json({ message: "OTP failed" });
  // }
});


// VERIFY OTP
// VERIFY OTP
router.post("/verify-otp", (req, res) => {
  const { phone, otp } = req.body;

  const record = otpStore[phone];

  if (!record) {
    return res.status(400).json({ message: "No OTP found" });
  }

  if (Date.now() > record.expiresAt) {
    delete otpStore[phone];
    return res.status(400).json({ message: "OTP expired" });
  }

  if (record.otp != otp) {
    return res.status(400).json({ message: "Invalid OTP" });
  }

  delete otpStore[phone];

  res.status(200).json({ message: "User verified successfully" });
});

// POST route to add a person
// router.post(
//   '/signup',
//   upload.fields([
//     { name: 'passportPhoto', maxCount: 1 },
//     { name: 'voterIdImage', maxCount: 1 }
//   ]),
//   async (req, res) => {
//     try {
//       const data = req.body;

//       // ✅ Attach uploaded file names if present
//       if (req.files?.passportPhoto) {
//         data.passportPhoto = req.files.passportPhoto[0].filename;
//       }

//       if (req.files?.voterIdImage) {
//         data.voterIdImage = req.files.voterIdImage[0].filename;
//       }

//       // ✅ Check if admin already exists
//       const adminUser = await User.findOne({ role: 'admin' });
//       if (data.role === 'admin' && adminUser) {
//         return res.status(400).json({ error: 'Admin user already exists' });
//       }

//       // ✅ Validate Aadhar
//       if (!/^\d{12}$/.test(data.aadharCardNumber)) {
//         return res.status(400).json({ error: 'Aadhar Card Number must be exactly 12 digits' });
//       }

//       // ✅ Check duplicate Aadhar
//       const existingUser = await User.findOne({ aadharCardNumber: data.aadharCardNumber });
//       if (existingUser) {
//         return res.status(400).json({ error: 'User with the same Aadhar Card Number already exists' });
//       }

//       // ✅ Create user
//       const newUser = new User(data);
//       const response = await newUser.save();

//       // ✅ Generate token
//       const payload = { id: response.id };
//       const token = generateToken(payload);

//       res.status(200).json({
//         response: response,
//         token: token
//       });

//     } catch (err) {
//       console.log(err);
//       res.status(500).json({ error: 'Internal Server Error' });
//     }
//   }
// );

// Login Route
router.post('/login', async(req, res) => {
    try{
        // Extract aadharCardNumber and password from request body
        const {aadharCardNumber, password} = req.body;

        // Check if aadharCardNumber or password is missing
        if (!aadharCardNumber || !password) {
            return res.status(400).json({ error: 'Aadhar Card Number and password are required' });
        }

        // Find the user by aadharCardNumber
        const user = await User.findOne({aadharCardNumber: aadharCardNumber});

        // If user does not exist or password does not match, return error
        if( !user || !(await user.comparePassword(password))){
            return res.status(401).json({error: 'Invalid Aadhar Card Number or Password'});
        }

        // generate Token 
        const payload = {
            id: user.id,
        }
        const token = generateToken(payload);

        // resturn token as response
        res.json({token})
    }catch(err){
        console.error(err);
        res.status(500).json({ error: 'Internal Server Error' });
    }
});

// Profile route
router.get('/profile', jwtAuthMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;

    const user = await User.findById(userId)
      .select("-password -__v");   // 🔥 remove sensitive fields

    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    res.status(200).json(user);  // send clean user object
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});


router.put('/profile/password', jwtAuthMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        error: 'Both currentPassword and newPassword are required'
      });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({
        error: 'New password must be at least 6 characters'
      });
    }

    const user = await User.findById(userId);

    if (!user || !(await user.comparePassword(currentPassword))) {
      return res.status(401).json({ error: 'Invalid current password' });
    }

    user.password = newPassword;  // bcrypt pre-save hook will hash
    await user.save();

    res.status(200).json({ message: 'Password updated successfully' });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

module.exports = router;
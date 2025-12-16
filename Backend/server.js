const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const jwt = require("jsonwebtoken");

const app = express();
app.use(cors());
app.use(express.json());

const SECRET = "JP_SECRET_KEY";

// MongoDB
const MONGO_URI = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/sweetshop";
mongoose
  .connect(MONGO_URI)
  .then(() => console.log("Connected to MongoDB"))
  .catch(err => console.error("MongoDB connection error:", err));

// Sweet schema
const Sweet = mongoose.model("Sweet", {
  name: String,
  price: Number,
  quantity: Number
});

// -------- AUTH --------
app.post("/login", (req, res) => {
  const { username, password } = req.body;

  if (username === "admin" && password === "1234") {
    const token = jwt.sign(
      { role: "admin" },
      SECRET,
      { expiresIn: "1h" }
    );
    return res.json({ token });
  }

  res.status(401).json({ message: "Invalid credentials" });
});

const auth = (req, res, next) => {
  const header = req.headers.authorization;
  if (!header) return res.sendStatus(403);

  const token = header.split(" ")[1];
  jwt.verify(token, SECRET, (err, user) => {
    if (err) return res.sendStatus(403);
    req.user = user;
    next();
  });
};

// -------- ROUTES --------
app.get("/sweets", async (req, res) => {
  try {
    const sweets = await Sweet.find();
    res.status(200).json(sweets);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Error fetching sweets" });
  }
});


app.post("/buy/:id", async (req, res) => {
  const { quantity } = req.body;
  const sweet = await Sweet.findById(req.params.id);

  if (sweet.quantity >= quantity) {
    sweet.quantity -= quantity;
    await sweet.save();
    res.send("Purchased");
  } else {
    res.status(400).send("Insufficient stock");
  }
});

app.post("/restock/:id", auth, async (req, res) => {
  if (req.user.role !== "admin") return res.sendStatus(403);

  const { quantity } = req.body;
  const sweet = await Sweet.findById(req.params.id);

  sweet.quantity += quantity;
  await sweet.save();
  res.send("Restocked");
});

// Health/root route (useful for Render/hosting to check `/`)
app.get("/", (req, res) => res.send("Backend running"));

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));

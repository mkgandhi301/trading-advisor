import "dotenv/config";
import express from "express";
import cors from "cors";
import path from "node:path";
import { fileURLToPath } from "node:url";
import api from "./routes/api.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
app.use(cors());
app.use(express.json({ limit: "1mb" }));
app.use("/api", api);
app.use(express.static(path.join(__dirname, "../frontend")));
app.get("*", (_req, res) => res.sendFile(path.join(__dirname, "../frontend/index.html")));

const port = Number(process.env.PORT || 3000);
app.listen(port, () => console.log(`Trading Advisor V1 running at http://localhost:${port}`));

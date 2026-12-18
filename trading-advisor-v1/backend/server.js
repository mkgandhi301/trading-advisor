import "dotenv/config";
import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { timingSafeEqual } from "node:crypto";
import api from "./routes/api.js";
const __dirname=path.dirname(fileURLToPath(import.meta.url));
const app=express();
app.use(express.json({limit:"1mb"}));
function safeEqual(a,b){const x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&timingSafeEqual(x,y);}
app.use((req,res,next)=>{
 const user=process.env.ADVISOR_USERNAME,pass=process.env.ADVISOR_PASSWORD;
 if(!user||!pass){return res.status(503).send("Private dashboard is not configured. Set ADVISOR_USERNAME and ADVISOR_PASSWORD in the hosting environment.");}
 const raw=req.headers.authorization||"",match=raw.match(/^Basic\s+(.+)$/i);
 if(match){let decoded="";try{decoded=Buffer.from(match[1],"base64").toString("utf8");}catch{}const i=decoded.indexOf(":");if(i>=0&&safeEqual(decoded.slice(0,i),user)&&safeEqual(decoded.slice(i+1),pass))return next();}
 res.setHeader("WWW-Authenticate",'Basic realm="Private Options Advisor", charset="UTF-8"');
 return res.status(401).send("Authentication required.");
});
app.use("/api",api);
app.use(express.static(path.join(__dirname,"../frontend")));
app.get("*",(_req,res)=>res.sendFile(path.join(__dirname,"../frontend/index.html")));
const port=Number(process.env.PORT||3000);
app.listen(port,()=>console.log("Private Options Advisor running on port "+port));

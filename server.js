/*
  Basit Express sunucusu:
  - POST /api/login  -> giriş bilgilerini alır ve Puppeteer oturumu başlatır (bellekte tutar)
  - POST /api/follow -> hedef kullanıcı listesi alır ve sırayla takip eder
  - GET /api/status  -> işlem durumu
*/
import express from 'express';
import dotenv from 'dotenv';
import bodyParser from 'body-parser';
import cors from 'cors';
import { startSessionIfNeeded, followUserBatch, getStatus } from './puppeteerWorker.js';

dotenv.config();
const app = express();
app.use(cors());
app.use(bodyParser.json());

const PORT = process.env.PORT || 4000;

let session = null;

app.post('/api/login', async (req, res) => {
  const { email, password, proxy } = req.body;
  try {
    session = await startSessionIfNeeded({ email, password, proxy });
    return res.json({ ok: true, message: 'Oturum başlatıldı' });
  } catch (err) {
    console.error('login error', err);
    return res.status(500).json({ ok: false, error: err.message });
  }
});

app.post('/api/follow', async (req, res) => {
  const { targets, delaySec = 5 } = req.body;
  if(!session || !session.page) return res.status(400).json({ ok:false, error: 'Oturum yok. Önce /api/login ile giriş yap.' });
  try{
    followUserBatch(session, targets, delaySec);
    return res.json({ ok:true, message: 'Takip işlemi başlatıldı' });
  }catch(err){
    console.error('follow error', err);
    return res.status(500).json({ ok:false, error: err.message });
  }
});

app.get('/api/status', (req,res)=>{
  return res.json(getStatus());
});

app.listen(PORT, ()=> console.log(`Server ${PORT} dinleniyor`));

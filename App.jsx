import React, {useState, useEffect} from 'react';
import axios from 'axios';

export default function App(){
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [targetsText, setTargetsText] = useState('teknofest\nselcukbayraktar');
  const [delay, setDelay] = useState(5);
  const [status, setStatus] = useState('Hazır');

  const api = axios.create({ baseURL: 'http://localhost:4000/api' });

  const login = async () =>{
    setStatus('Giriş deneniyor...');
    try{
      const r = await api.post('/login', { email, password });
      if(r.data.ok) setStatus('Oturum açıldı');
    }catch(err){ setStatus('Giriş hatası: '+(err.response?.data?.error||err.message)); }
  };

  const startFollow = async ()=>{
    const targets = targetsText.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
    setStatus('Takip başlatılıyor...');
    try{
      const r = await api.post('/follow', { targets, delaySec: delay });
      if(r.data.ok) setStatus('Takip işlemi başlatıldı');
    }catch(err){ setStatus('Başlatma hatası: '+(err.response?.data?.error||err.message)); }
  };

  const fetchStatus = async ()=>{
    try{ const r = await api.get('/status'); setStatus(JSON.stringify(r.data)); }catch(e){}
  };

  useEffect(()=>{ const t = setInterval(fetchStatus,3000); return ()=>clearInterval(t); },[]);

  return (
    <div style={{padding:20,fontFamily:'Arial'}}>
      <h1>Next AutoFollow</h1>
      <div style={{marginBottom:10}}>
        <input placeholder="Next email" value={email} onChange={e=>setEmail(e.target.value)} />
        <input placeholder="Next password" value={password} type="password" onChange={e=>setPassword(e.target.value)} />
        <button onClick={login}>Giriş Yap</button>
      </div>

      <textarea rows={8} cols={40} value={targetsText} onChange={e=>setTargetsText(e.target.value)} />
      <div>
        <label>Delay (s): </label>
        <input type="number" min={3} max={60} value={delay} onChange={e=>setDelay(parseInt(e.target.value)||3)} />
      </div>
      <div>
        <button onClick={startFollow}>Takibi Başlat</button>
      </div>

      <div style={{marginTop:20}}>
        <strong>Status:</strong>
        <div>{status}</div>
      </div>

    </div>
  );
}

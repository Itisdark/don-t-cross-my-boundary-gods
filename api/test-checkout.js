const crypto=require('node:crypto');
module.exports=async(req,res)=>{
res.setHeader('Cache-Control','no-store');
if(process.env.VERCEL_ENV!=='preview'||process.env.CASHFREE_ENV!=='sandbox')return res.status(403).json({error:'Sandbox only'});
const headers={'x-client-id':process.env.CASHFREE_APP_ID,'x-client-secret':process.env.CASHFREE_SECRET_KEY,'x-api-version':'2023-08-01','Content-Type':'application/json'};
const base='https://sandbox.cashfree.com/pg/orders';
try{
if(req.method==='POST'){
const id='comic_test_'+crypto.randomUUID().replace(/-/g,'');
const r=await fetch(base,{method:'POST',headers,body:JSON.stringify({order_id:id,order_amount:99,order_currency:'INR',customer_details:{customer_id:'sandbox_reader',customer_phone:'9999999999'},order_meta:{return_url:'https://'+process.env.VERCEL_URL+'/test-checkout.html?order_id={order_id}'}}),signal:AbortSignal.timeout(15000)});
const d=await r.json();if(!r.ok)return res.status(502).json({error:'Cashfree rejected test order',providerStatus:r.status});
return res.json({order_id:id,payment_session_id:d.payment_session_id});
}
if(req.method==='GET'){
const id=req.query.order_id;if(typeof id!=='string'||!/^comic_test_[a-f0-9]{32}$/.test(id))return res.status(400).json({error:'Invalid order'});
const r=await fetch(base+'/'+id,{headers,signal:AbortSignal.timeout(15000)});const d=await r.json();if(!r.ok)return res.status(502).json({error:'Verification failed',providerStatus:r.status});
return res.json({verified:d.order_id===id&&d.order_status==='PAID'&&Number(d.order_amount)===99&&d.order_currency==='INR',status:d.order_status});
}
return res.status(405).end();
}catch{return res.status(502).json({error:'Sandbox unavailable'});}
};
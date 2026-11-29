module.exports = async function(req,res) {
  res.setHeader('Cache-Control','no-store');
  if(req.method !== 'GET') return res.status(405).json({error:'Method not allowed'});
  if(process.env.VERCEL_ENV !== 'preview' || process.env.CASHFREE_ENV !== 'sandbox') return res.status(403).json({error:'Sandbox only'});
  const id=process.env.CASHFREE_APP_ID, secret=process.env.CASHFREE_SECRET_KEY;
  if(!id || !secret) return res.status(503).json({status:'missing_configuration'});
  try {
    const response=await fetch('https://sandbox.cashfree.com/pg/orders/nonexistent_sandbox_probe_2026',{headers:{'x-client-id':id,'x-client-secret':secret,'x-api-version':'2023-08-01','accept':'application/json'},signal:AbortSignal.timeout(10000)});
    return res.status(200).json({status:response.status===404?'sandbox_order_not_found':response.ok?'sandbox_reachable':response.status===401||response.status===403?'authentication_rejected':'sandbox_check_inconclusive',providerStatus:response.status});
  } catch {return res.status(502).json({status:'sandbox_unreachable'});}
};
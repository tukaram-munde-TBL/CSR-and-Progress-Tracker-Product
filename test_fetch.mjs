import https from 'https';

const url = "https://fioehwoexsrshfnzdalb.supabase.co/storage/v1/object/public/company-documents/2aebb2b4-2386-496e-a751-e75ff8337604/logo-1773055643062-Swavelle_logo-removebg-preview.png";

https.get(url, (res) => {
  console.log('Status Code:', res.statusCode);
  let body = '';
  res.on('data', chunk => body += chunk);
  res.on('end', () => console.log('Body:', body));
});
